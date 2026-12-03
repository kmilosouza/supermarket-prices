import { describe, expect, it } from "vitest";
import { matchesItem } from "../src/lib/basket";
import { MAIN_PRODUCTS, mainProduct } from "../src/lib/catalog";
import { toBasketItems } from "../src/lib/list";
import type { Product } from "../src/lib/types";

const p = (name: string, quantity?: string): Product => ({
  store: "continente",
  id: name,
  name,
  price: 1,
  quantity,
  url: "https://example.test/x",
  relevance: 1,
});
const item = (id: string) => mainProduct(id)!;

describe("main products", () => {
  it("are 20 unique items with a pack size", () => {
    expect(MAIN_PRODUCTS).toHaveLength(20);
    expect(new Set(MAIN_PRODUCTS.map((i) => i.id)).size).toBe(20);
    for (const i of MAIN_PRODUCTS) expect(i.size).toBeDefined();
    expect(MAIN_PRODUCTS.slice(0, 3).map((i) => i.id)).toEqual(["leite", "leite-magro", "arroz"]);
  });

  it("only exposes items shown in the panel", () => {
    expect(mainProduct("arroz")?.label).toBe("Arroz agulha 1 kg");
    expect(mainProduct("nope")).toBeUndefined();
  });

  it("match the right products", () => {
    expect(matchesItem(item("leite-magro"), p("Leite UHT Magro", "1 L"))).toBe(true);
    expect(matchesItem(item("leite-magro"), p("Leite UHT Magro Continente", "emb. 6 x 1 lt"))).toBe(false);
    expect(matchesItem(item("iogurte"), p("Iogurte Natural Mimosa", "emb. 480 gr (4 un)"))).toBe(true);
    expect(matchesItem(item("iogurte"), p("Iogurte Magro Natural Mimosa", "emb. 480 gr (4 un)"))).toBe(false);
    expect(matchesItem(item("fiambre"), p("Fiambre de Peito de Peru Fatiado", "emb. 200 gr"))).toBe(false);
    expect(matchesItem(item("detergente"), p("Detergente Manual Loiça Limão Continente", "emb. 1 lt"))).toBe(true);
    expect(matchesItem(item("pasta-dentes"), p("Pasta de Dentes Herbal Continente", "emb. 100 ml"))).toBe(false);
  });
});

describe("list requests with ticked items", () => {
  it("uses the main product's own rules and the quantity", () => {
    const r = toBasketItems({ items: [{ id: "leite", qty: 6 }, { query: "bolachas de chocolate", size: { amount: 0.2, unit: "kg" }, qty: 1 }] });
    if ("error" in r) throw new Error(r.error);
    expect(r[0]).toMatchObject({ id: "leite", label: "Leite UHT meio-gordo 1 L", qty: 6, size: { min: 1, max: 1, unit: "L" } });
    expect(r[1]).toMatchObject({ label: "Bolachas de chocolate · 200 g", qty: 1 });
  });

  it("ignores an item ticked twice and rejects unknown ids", () => {
    const r = toBasketItems({ items: [{ id: "sal", qty: 1 }, { id: "sal", qty: 3 }] });
    expect(Array.isArray(r) && r.length).toBe(1);
    expect(toBasketItems({ items: [{ id: "caviar", qty: 1 }] })).toEqual({ error: "Produto 1: produto desconhecido." });
  });
});
