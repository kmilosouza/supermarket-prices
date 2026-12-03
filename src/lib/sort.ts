import type { Product } from "./types";

export type SortKey = "relevance" | "price" | "unit" | "store";
export type SortDir = "asc" | "desc";

/** Direction each sort starts in when selected: best match first, cheapest first, A–Z. */
export const DEFAULT_DIR: Record<SortKey, SortDir> = {
  relevance: "desc",
  price: "asc",
  unit: "asc",
  store: "asc",
};

/**
 * Sorts products by `key` in direction `dir`. Ties are always broken by the lowest price.
 * For unit price, products are grouped by unit (€/kg, €/L, …) and those without a unit
 * price stay at the end in either direction.
 */
export function sortProducts(products: Product[], key: SortKey, dir: SortDir): Product[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...products].sort((a, b) => {
    const byPrice = a.price - b.price;
    switch (key) {
      case "relevance":
        return sign * (a.relevance - b.relevance) || byPrice;
      case "price":
        return sign * byPrice;
      case "store":
        return sign * a.store.localeCompare(b.store) || byPrice;
      case "unit": {
        const au = a.unitPrice;
        const bu = b.unitPrice;
        if (!au || !bu) return au ? -1 : bu ? 1 : byPrice;
        return au.unit.localeCompare(bu.unit) || sign * (au.value - bu.value) || byPrice;
      }
    }
  });
}
