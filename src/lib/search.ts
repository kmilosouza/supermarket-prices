import { deriveUnitPrice } from "./parse";
import { relevance } from "./relevance";
import { STORES } from "./stores";
import type { ParsedProduct } from "./types";
import type { SearchResponse, StoreResult } from "./types";

const TIMEOUT_MS = 10_000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;

const cache = new Map<string, { at: number; data: SearchResponse }>();

export function normalizeQuery(q: string): string {
  return q.trim().replace(/\s+/g, " ").toLowerCase();
}

export async function searchAllStores(rawQuery: string): Promise<SearchResponse> {
  const query = normalizeQuery(rawQuery);
  const hit = cache.get(query);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data;

  const results: StoreResult[] = await Promise.all(
    STORES.map(async (store) => {
      try {
        const products = (await store.search(query, AbortSignal.timeout(TIMEOUT_MS)))
          .map(withUnitPrice)
          .map((p) => ({ ...p, relevance: relevance(query, p.name, p.brand) }));
        return { store: store.id, storeName: store.name, products };
      } catch (err) {
        const message =
          err instanceof Error && err.name === "TimeoutError" ? "Timed out" : err instanceof Error ? err.message : "Failed";
        console.error(`[search] ${store.id} failed for "${query}":`, err);
        return { store: store.id, storeName: store.name, products: [], error: message };
      }
    }),
  );

  const data: SearchResponse = { query, results };
  // Only cache when every store answered, so a transient failure is retried next time.
  if (results.every((r) => !r.error)) {
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
    cache.set(query, { at: Date.now(), data });
  }
  return data;
}

/** Fills in a unit price from the pack size or product name when the store doesn't show one. */
function withUnitPrice(p: ParsedProduct): ParsedProduct {
  if (p.unitPrice) return p;
  const unitPrice = deriveUnitPrice(p.price, p.quantity, p.name);
  return unitPrice ? { ...p, unitPrice } : p;
}
