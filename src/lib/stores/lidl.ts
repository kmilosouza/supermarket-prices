// Lidl Portugal has no online grocery shop. Its site search API only returns products
// from current and upcoming in-store promotions (leaflet offers), each with a date range.

import type { ParsedProduct } from "../types";
import { absoluteUrl, cleanText, parseSize } from "../parse";

const BASE = "https://www.lidl.pt";
const SEARCH = `${BASE}/q/api/search`;

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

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

export function parseLidl(json: { items?: LidlItem[] }, now = Date.now()): ParsedProduct[] {
  const products: ParsedProduct[] = [];
  for (const item of json.items ?? []) {
    const d = item.gridbox?.data;
    const price = d?.price?.price;
    const url = absoluteUrl(d?.canonicalUrl, BASE);
    // "- Assar de Novilho" when the product has no brand.
    const name = cleanText(d?.fullTitle).replace(/^-\s*/, "");
    if (!d || !price || !url || !name) continue;

    const window = d.stockAvailability?.badgeInfoV2?.[0];
    if (window?.validUntil && window.validUntil * 1000 < now) continue; // offer already ended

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
    });
  }
  return products;
}

export async function searchLidl(q: string, signal?: AbortSignal) {
  const url = new URL(SEARCH);
  url.searchParams.set("q", q);
  url.searchParams.set("locale", "pt_PT");
  url.searchParams.set("assortment", "PT");
  url.searchParams.set("version", "v2.0.0");
  url.searchParams.set("fetchsize", "48");
  return parseLidl(await fetchWithRetry(url, signal));
}

// Lidl's CDN intermittently answers 401 (bot protection); retry once after a short pause.
// Lidl results are also cached longer (see STORES) to keep request volume low.
const RETRY_DELAY_MS = 1500;

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), reject(signal.reason)), { once: true });
  });

async function fetchWithRetry(url: URL, signal?: AbortSignal): Promise<{ items?: LidlItem[] }> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json", "Accept-Language": "pt-PT,pt;q=0.9" },
      signal,
      cache: "no-store",
    });
    if (res.ok) return res.json();
    if (attempt === 0 && [401, 403, 429].includes(res.status)) {
      await sleep(RETRY_DELAY_MS, signal);
      continue;
    }
    throw new Error(res.status === 401 || res.status === 403 ? "Bloqueado temporariamente pelo Lidl" : `HTTP ${res.status}`);
  }
}
