import type { Product } from "./types";

export interface Deals {
  /** Lowest shelf price. */
  cheapest?: Product;
  /** Lowest price per kg/L, among products sharing the most common unit in the results. */
  bestUnit?: Product;
}

export function findDeals(products: Product[]): Deals {
  if (products.length === 0) return {};

  const cheapest = products.reduce((a, b) => (b.price < a.price ? b : a));

  const counts = new Map<string, number>();
  for (const p of products) {
    const unit = p.unitPrice?.unit;
    if (unit === "kg" || unit === "L") counts.set(unit, (counts.get(unit) ?? 0) + 1);
  }
  const unit = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const sameUnit = unit ? products.filter((p) => p.unitPrice?.unit === unit) : [];
  const bestUnit = sameUnit.length
    ? sameUnit.reduce((a, b) => (b.unitPrice!.value < a.unitPrice!.value ? b : a))
    : undefined;

  return { cheapest, bestUnit };
}

/** Discount in whole percent when a product is on promotion, e.g. 23 for 1.00 → 0.77. */
export function discountPercent(p: Pick<Product, "price" | "listPrice">): number | undefined {
  if (!p.listPrice || p.listPrice <= p.price) return undefined;
  const pct = Math.round((1 - p.price / p.listPrice) * 100);
  return pct >= 1 ? pct : undefined;
}
