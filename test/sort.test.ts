import { describe, expect, it } from "vitest";
import { DEFAULT_DIR, sortProducts } from "../src/lib/sort";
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

const ids = (list: Product[]) => list.map((x) => x.id);

describe("sortProducts", () => {
  const items = [
    p("a", { price: 3, relevance: 1, store: "lidl", unitPrice: { value: 6, unit: "kg" } }),
    p("b", { price: 1, relevance: 0.5, store: "auchan", unitPrice: { value: 2, unit: "kg" } }),
    p("c", { price: 2, relevance: 1.1, store: "pingodoce" }),
    p("d", { price: 4, relevance: 1, store: "continente", unitPrice: { value: 1, unit: "L" } }),
  ];

  it("sorts by price both ways", () => {
    expect(ids(sortProducts(items, "price", "asc"))).toEqual(["b", "c", "a", "d"]);
    expect(ids(sortProducts(items, "price", "desc"))).toEqual(["d", "a", "c", "b"]);
  });

  it("sorts by relevance, ties by lowest price", () => {
    expect(ids(sortProducts(items, "relevance", "desc"))).toEqual(["c", "a", "d", "b"]);
    expect(ids(sortProducts(items, "relevance", "asc"))).toEqual(["b", "a", "d", "c"]);
  });

  it("sorts by store both ways", () => {
    expect(ids(sortProducts(items, "store", "asc"))).toEqual(["b", "d", "a", "c"]);
    expect(ids(sortProducts(items, "store", "desc"))).toEqual(["c", "a", "d", "b"]);
  });

  it("sorts unit price within each unit and keeps products without one last", () => {
    // €/kg group first, then €/L; "c" has no unit price.
    expect(ids(sortProducts(items, "unit", "asc"))).toEqual(["b", "a", "d", "c"]);
    expect(ids(sortProducts(items, "unit", "desc"))).toEqual(["a", "b", "d", "c"]);
  });

  it("does not mutate the input", () => {
    const before = ids(items);
    sortProducts(items, "price", "desc");
    expect(ids(items)).toEqual(before);
  });

  it("starts each sort in its natural direction", () => {
    expect(DEFAULT_DIR).toEqual({ relevance: "desc", price: "asc", unit: "asc", store: "asc" });
  });
});
