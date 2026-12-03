import { BASKET_ITEMS, buildBasket, type BasketResult } from "./basket";
import { searchAllStores } from "./search";
import { STORES } from "./stores";
import type { Product, StoreId } from "./types";

// Lidl only has its weekly leaflet offers, not a catalogue, so it can't price a basket.
const BASKET_STORES = STORES.filter((s) => s.id !== "lidl");
const inBasket = new Set<StoreId>(BASKET_STORES.map((s) => s.id));

const CONCURRENCY = 3; // items searched at the same time (each hits every store)
const CACHE_TTL_MS = 30 * 60 * 1000;

let cached: { at: number; result: BasketResult } | null = null;
let inFlight: Promise<BasketResult> | null = null;

async function build(): Promise<BasketResult> {
  const productsPerItem: Product[][] = new Array(BASKET_ITEMS.length);
  const failed = new Set<StoreId>();
  let next = 0;

  async function worker() {
    while (next < BASKET_ITEMS.length) {
      const i = next++;
      const { results } = await searchAllStores(BASKET_ITEMS[i].query);
      const ours = results.filter((r) => inBasket.has(r.store));
      for (const r of ours) if (r.error) failed.add(r.store);
      productsPerItem[i] = ours.flatMap((r) => r.products);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return buildBasket(
    BASKET_ITEMS,
    productsPerItem,
    BASKET_STORES.map((s) => ({ id: s.id, name: s.name, unavailable: failed.has(s.id) })),
  );
}

/** Cheapest cabaz básico, combined and per store. Cached for 30 min; concurrent calls share one build. */
export async function getBasket(): Promise<BasketResult> {
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.result;
  inFlight ??= build()
    .then((result) => {
      // Don't keep a result that was affected by a store outage.
      if (result.unavailableStores.length === 0) cached = { at: Date.now(), result };
      return result;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}
