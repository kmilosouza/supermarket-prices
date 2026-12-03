import { deriveUnitPrice } from "./parse";
import { relevance } from "./relevance";
import { STORES, type StoreAdapter } from "./stores";
import type { ParsedProduct, SearchResponse, StoreResult } from "./types";

const TIMEOUT_MS = 10_000;
const DEFAULT_CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 2000;

/** Per-store cache, so one failing store doesn't force re-querying the others. */
const cache = new Map<string, { expires: number; products: ParsedProduct[] }>();

export function normalizeQuery(q: string): string {
  return q.trim().replace(/\s+/g, " ").toLowerCase();
}

async function searchStore(store: StoreAdapter, query: string): Promise<ParsedProduct[]> {
  const key = `${store.id}:${query}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.products;

  const products = (await store.search(query, AbortSignal.timeout(TIMEOUT_MS))).map(withUnitPrice);
  const ttl = store.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
  if (ttl > 0) {
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
    cache.set(key, { expires: Date.now() + ttl, products });
  }
  return products;
}

export async function searchAllStores(rawQuery: string): Promise<SearchResponse> {
  const query = normalizeQuery(rawQuery);

  const results: StoreResult[] = await Promise.all(
    STORES.map(async (store) => {
      try {
        const products = (await searchStore(store, query)).map((p) => ({
          ...p,
          relevance: relevance(query, p.name, p.brand),
        }));
        return { store: store.id, storeName: store.name, products };
      } catch (err) {
        const message =
          err instanceof Error && err.name === "TimeoutError"
            ? "o site não respondeu a tempo."
            : err instanceof Error
              ? err.message
              : "erro desconhecido.";
        console.error(`[search] ${store.id} failed for "${query}":`, message);
        return { store: store.id, storeName: store.name, products: [], error: message };
      }
    }),
  );

  return { query, results };
}

/** Fills in a unit price from the pack size or product name when the store doesn't show one. */
function withUnitPrice(p: ParsedProduct): ParsedProduct {
  if (p.unitPrice) return p;
  const unitPrice = deriveUnitPrice(p.price, p.quantity, p.name);
  return unitPrice ? { ...p, unitPrice } : p;
}
