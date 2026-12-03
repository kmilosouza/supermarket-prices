import { describe, expect, it } from "vitest";
import { discountPercent, findDeals } from "../src/lib/deals";
import type { Product } from "../src/lib/types";

const p = (id: string, over: Partial<Product>): Product => ({
  store: "continente",
  id,
  name: id,
  price: 1,
  url: `https://example.test/${id}`,
  relevance: 1,
  ...over,
});

describe("findDeals", () => {
  it("finds the lowest price and the best price per most common unit", () => {
    const deals = findDeals([
      p("small", { price: 0.9, unitPrice: { value: 3.6, unit: "kg" } }),
      p("big", { price: 2.5, unitPrice: { value: 2.5, unit: "kg" } }),
      p("mid", { price: 1.8, unitPrice: { value: 3, unit: "kg" } }),
      p("drink", { price: 1, unitPrice: { value: 1, unit: "L" } }),
    ]);
    expect(deals.cheapest?.id).toBe("small");
    expect(deals.bestUnit?.id).toBe("big"); // kg is the most common unit
  });

  it("handles empty lists and products without unit prices", () => {
    expect(findDeals([])).toEqual({});
    const deals = findDeals([p("a", { price: 2 }), p("b", { price: 1 })]);
    expect(deals.cheapest?.id).toBe("b");
    expect(deals.bestUnit).toBeUndefined();
  });
});

describe("discountPercent", () => {
  it("computes whole-percent discounts", () => {
    expect(discountPercent({ price: 0.77, listPrice: 1 })).toBe(23);
    expect(discountPercent({ price: 1.25, listPrice: 1.64 })).toBe(24);
  });
  it("ignores missing or non-discounts", () => {
    expect(discountPercent({ price: 1 })).toBeUndefined();
    expect(discountPercent({ price: 1, listPrice: 1 })).toBeUndefined();
    expect(discountPercent({ price: 0.999, listPrice: 1 })).toBeUndefined();
  });
});
