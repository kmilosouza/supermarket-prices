// Lidl Portugal has no online grocery shop. Its site search API only returns products
// from current and upcoming in-store promotions (leaflet offers), each with a date range.
//
// Lidl's CDN bot protection blocks bursts of requests, so instead of querying Lidl on every
// search we download the whole offer list (~250 products, a few pages) every few hours and
// search that copy locally.

import type { ParsedProduct } from "../types";
import { absoluteUrl, cleanText, parseSize } from "../parse";
import { relevance } from "../relevance";

const BASE = "https://www.lidl.pt";
const SEARCH = `${BASE}/q/api/search`;

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

const PAGE_SIZE = 60; // the API caps fetchsize at 60
const MAX_PRODUCTS = 1000;
const PAGE_GAP_MS = 400;
const PAGE_TIMEOUT_MS = 15_000;
const RETRY_DELAY_MS = 2000;
const REFRESH_AFTER_MS = 6 * 60 * 60 * 1000;
/** If a refresh fails, keep serving the previous copy for this long. */
const STALE_MAX_MS = 48 * 60 * 60 * 1000;
/** After a failed download with nothing cached, don't contact Lidl again for this long. */
const FAILURE_COOLDOWN_MS = 5 * 60 * 1000;

export const LIDL_BLOCKED_MESSAGE = "o site do Lidl bloqueou temporariamente os pedidos. Tente daqui a alguns minutos.";

interface LidlBadge {
  text?: string;
}
interface LidlItem {
  type?: string;
  gridbox?: {
    data?: {
      itemId?: number;
      fullTitle?: string;
      brand?: { name?: string };
      canonicalUrl?: string;
      image?: string;
      price?: {
        price?: number;
        packaging?: { text?: string };
        basePrice?: { text?: string };
        discount?: { deletedPrice?: number };
      };
      stockAvailability?: {
        badgeInfoV2?: { badges?: LidlBadge[]; validUntil?: number }[];
        badgeInfo?: { badges?: LidlBadge[] };
      };
    };
  };
}

/** Parses Lidl's "1 L = 0,83" / "1 kg = 3,49" / "100 g = 0,59" into a per-kg/L price. */
export function parseLidlBasePrice(text: string | undefined) {
  const m = text?.match(/^(.+?)=\s*(\d+(?:[.,]\d+)?)/);
  if (!m) return undefined;
  const size = parseSize(m[1]);
  const value = Number(m[2].replace(",", "."));
  if (!size || !Number.isFinite(value)) return undefined;
  return { value: Math.round((value / size.amount) * 100) / 100, unit: size.unit };
}

/** A parsed Lidl product plus the end of its in-store availability window (ms). */
export type LidlProduct = ParsedProduct & { validUntil?: number };

export function parseLidlItems(json: { items?: LidlItem[] }): LidlProduct[] {
  const products: LidlProduct[] = [];
  for (const item of json.items ?? []) {
    const d = item.gridbox?.data;
    const price = d?.price?.price;
    const url = absoluteUrl(d?.canonicalUrl, BASE);
    // "- Assar de Novilho" when the product has no brand.
    const name = cleanText(d?.fullTitle).replace(/^-\s*/, "");
    if (!d || !price || !url || !name) continue;

    const window = d.stockAvailability?.badgeInfoV2?.[0];
    const brand = cleanText(d.brand?.name);
    const deleted = d.price?.discount?.deletedPrice;
    products.push({
      store: "lidl",
      id: String(d.itemId ?? url),
      name,
      brand: brand && brand !== "-" ? brand : undefined,
      price,
      listPrice: deleted && deleted > price ? deleted : undefined,
      unitPrice: parseLidlBasePrice(d.price?.basePrice?.text),
      quantity: cleanText(d.price?.packaging?.text) || undefined,
      imageUrl: absoluteUrl(d.image, BASE),
      url,
      availability:
        cleanText(window?.badges?.[0]?.text ?? d.stockAvailability?.badgeInfo?.badges?.[0]?.text) || undefined,
      validUntil: window?.validUntil ? window.validUntil * 1000 : undefined,
    });
  }
  return products;
}

const isCurrent = (p: LidlProduct, now: number) => !p.validUntil || p.validUntil >= now;

function toParsed(p: LidlProduct): ParsedProduct {
  const rest = { ...p };
  delete rest.validUntil;
  return rest;
}

/** Products from one API response that are still available at `now`. */
export function parseLidl(json: { items?: LidlItem[] }, now = Date.now()): ParsedProduct[] {
  return parseLidlItems(json)
    .filter((p) => isCurrent(p, now))
    .map(toParsed);
}

// ---------------------------------------------------------------------------
// Offer catalog: downloaded in full, refreshed every few hours, searched locally.

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

class LidlBlockedError extends Error {
  constructor() {
    super(LIDL_BLOCKED_MESSAGE);
  }
}

async function fetchPage(offset: number): Promise<{ items?: LidlItem[]; numFound?: number }> {
  const url = new URL(SEARCH);
  url.searchParams.set("q", ""); // empty query = every current offer
  url.searchParams.set("locale", "pt_PT");
  url.searchParams.set("assortment", "PT");
  url.searchParams.set("version", "v2.0.0");
  url.searchParams.set("fetchsize", String(PAGE_SIZE));
  url.searchParams.set("offset", String(offset));

  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json", "Accept-Language": "pt-PT,pt;q=0.9" },
        signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
        cache: "no-store",
      });
    } catch (err) {
      // The CDN sometimes drops the connection instead of answering 401.
      if (err instanceof Error && err.name === "TimeoutError") throw err;
      if (attempt === 0) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      throw new LidlBlockedError();
    }
    if (res.ok) return res.json();
    if ([401, 403, 429].includes(res.status)) {
      if (attempt === 0) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      throw new LidlBlockedError();
    }
    throw new Error(`o site respondeu com erro (HTTP ${res.status}).`);
  }
}

interface Catalog {
  fetchedAt: number;
  products: LidlProduct[];
  /** False when Lidl blocked us part-way through; the rest is retried after the cooldown. */
  complete: boolean;
}

async function downloadCatalog(): Promise<Catalog> {
  const byId = new Map<string, LidlProduct>();
  let total = Infinity;
  for (let offset = 0; offset < Math.min(total, MAX_PRODUCTS); offset += PAGE_SIZE) {
    if (offset > 0) await sleep(PAGE_GAP_MS);
    let page: Awaited<ReturnType<typeof fetchPage>>;
    try {
      page = await fetchPage(offset);
    } catch (err) {
      // Keep what we already have rather than discarding it.
      if (byId.size === 0) throw err;
      console.error(`[lidl] stopped at offset ${offset}:`, err instanceof Error ? err.message : err);
      return { fetchedAt: Date.now(), products: [...byId.values()], complete: false };
    }
    total = page.numFound ?? 0;
    if (!page.items?.length) break;
    for (const p of parseLidlItems(page)) byId.set(p.id, p);
  }
  return { fetchedAt: Date.now(), products: [...byId.values()], complete: true };
}

let catalog: Catalog | null = null;
let inFlight: Promise<LidlProduct[]> | null = null;
let lastFailureAt = 0;

function refresh(): Promise<LidlProduct[]> {
  inFlight ??= downloadCatalog()
    .then((fresh) => {
      // A partial download shouldn't replace a fuller copy we already hold.
      if (fresh.complete || !catalog || fresh.products.length >= catalog.products.length) catalog = fresh;
      if (!fresh.complete) lastFailureAt = Date.now();
      return catalog.products;
    })
    .catch((err) => {
      lastFailureAt = Date.now();
      console.error("[lidl] catalog download failed:", err instanceof Error ? err.message : err);
      throw err;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/**
 * Returns the offer list. A fresh copy is used as is; an older one (up to STALE_MAX_MS) is
 * returned immediately while a refresh runs in the background. After a failed download,
 * Lidl isn't contacted again for FAILURE_COOLDOWN_MS.
 */
export async function getCatalog(now = Date.now()): Promise<LidlProduct[]> {
  const usable = catalog && now - catalog.fetchedAt < STALE_MAX_MS ? catalog : null;
  const refreshAfter = usable?.complete ? REFRESH_AFTER_MS : FAILURE_COOLDOWN_MS;
  if (usable && now - usable.fetchedAt < refreshAfter) return usable.products;

  const coolingDown = now - lastFailureAt < FAILURE_COOLDOWN_MS;
  if (usable) {
    if (!coolingDown) refresh().catch(() => {}); // background; keep serving the current copy
    return usable.products;
  }
  if (coolingDown && !inFlight) throw new LidlBlockedError();
  return refresh();
}

/** Test helper: forget the downloaded catalog and failure state. */
export function resetLidlCatalog() {
  catalog = null;
  inFlight = null;
  lastFailureAt = 0;
}

/** Waits for `promise`, but gives up early if the search is aborted (the download keeps going). */
function untilAborted<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    promise.then(resolve, reject);
  });
}

/** Searches the locally held offer list; returns products sharing at least one word with the query. */
export function searchLidlCatalog(products: LidlProduct[], q: string, now = Date.now()): ParsedProduct[] {
  return products
    .filter((p) => isCurrent(p, now) && relevance(q, p.name, p.brand) > 0)
    .map(toParsed);
}

export async function searchLidl(q: string, signal?: AbortSignal) {
  const products = await untilAborted(getCatalog(), signal);
  return searchLidlCatalog(products, q);
}
