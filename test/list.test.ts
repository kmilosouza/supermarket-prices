import { describe, expect, it } from "vitest";
import { buildBasket, matchesItem, type BasketItem } from "../src/lib/basket";
import { formatSize, listKey, listLabel, MAX_LIST_ITEMS, toBasketItems } from "../src/lib/list";
import type { Product } from "../src/lib/types";

const p = (name: string, over: Partial<Product> = {}): Product => ({
  store: "continente",
  id: name,
  name,
  price: 1,
  url: "https://example.test/produto/x",
  relevance: 1,
  ...over,
});

const items = (body: unknown) => {
  const r = toBasketItems(body);
  if ("error" in r) throw new Error(r.error);
  return r;
};

describe("list labels and keys", () => {
  it("formats sizes", () => {
    expect(formatSize({ amount: 0.38, unit: "kg" })).toBe("380 g");
    expect(formatSize({ amount: 0.9, unit: "L" })).toBe("900 ml");
    expect(formatSize({ amount: 5, unit: "kg" })).toBe("5 kg");
    expect(formatSize({ amount: 1.5, unit: "L" })).toBe("1,5 L");
  });

  it("labels an entry with the searched words and the size", () => {
    expect(listLabel("leite ninho", { amount: 0.38, unit: "kg" })).toBe("Leite ninho · 380 g");
    expect(listLabel(" banana prata ")).toBe("Banana prata");
  });

  it("treats the same words and size as the same entry", () => {
    expect(listKey("Leite Ninho", { amount: 0.38, unit: "kg" })).toBe(listKey("leite  ninho", { amount: 0.38, unit: "kg" }));
    expect(listKey("leite ninho", { amount: 0.38, unit: "kg" })).not.toBe(listKey("leite ninho", { amount: 0.75, unit: "kg" }));
  });
});

describe("toBasketItems", () => {
  it("builds items that match the words in the chosen size", () => {
    const [ninho] = items({ items: [{ query: "leite ninho", size: { amount: 0.38, unit: "kg" }, qty: 2 }] });
    expect(ninho).toMatchObject({ label: "Leite ninho · 380 g", qty: 2, size: { min: 0.38, max: 0.38, unit: "kg" } });
    expect(matchesItem(ninho, p("Leite em Pó Ninho Integral 380g"))).toBe(true);
    expect(matchesItem(ninho, p("Leite em Pó Ninho Integral 750g"))).toBe(false);
    expect(matchesItem(ninho, p("Leite em Pó Itambé 380g"))).toBe(false);
  });

  it("reads the size from the store's quantity field", () => {
    const [azeite] = items({ items: [{ query: "azeite gallo", size: { amount: 0.75, unit: "L" }, qty: 1 }] });
    expect(matchesItem(azeite, p("Azeite Virgem Extra Gallo", { quantity: "emb. 75 cl" }))).toBe(true);
    expect(matchesItem(azeite, p("Azeite Virgem Extra Gallo", { quantity: "emb. 1 lt" }))).toBe(false);
  });

  it("also finds the words in the brand", () => {
    const [pilao] = items({ items: [{ query: "café pilão", size: { amount: 0.5, unit: "kg" }, qty: 1 }] });
    expect(matchesItem(pilao, p("Café Torrado e Moído Tradicional 500g", { brand: "Pilão" }))).toBe(true);
  });

  it("accepts any size when the picked product had none", () => {
    const [banana] = items({ items: [{ query: "banana prata", qty: 1 }] });
    expect(banana.size).toBeUndefined();
    expect(matchesItem(banana, p("Banana Prata Kg"))).toBe(true);
  });

  it("clamps quantities", () => {
    const r = items({ items: [{ query: "arroz", qty: 0 }, { query: "feijão", qty: 500 }, { query: "sal", qty: 1.5 }] });
    expect(r.map((i) => i.qty)).toEqual([1, 99, 1]);
  });

  it("rejects invalid lists", () => {
    expect(toBasketItems({})).toEqual({ error: "A lista está vazia." });
    expect(toBasketItems({ items: [] })).toEqual({ error: "A lista está vazia." });
    expect(toBasketItems({ items: [{ query: "a", qty: 1 }] })).toEqual({ error: "Produto 1: pesquisa inválida." });
    expect(toBasketItems({ items: [{ query: "arroz", size: { amount: -1, unit: "kg" }, qty: 1 }] })).toEqual({
      error: "Produto 1: tamanho inválido.",
    });
    expect(toBasketItems({ items: [{ query: "arroz", size: { amount: 1, unit: "un" }, qty: 1 }] })).toHaveProperty("error");
    const tooMany = Array.from({ length: MAX_LIST_ITEMS + 1 }, () => ({ query: "arroz", qty: 1 }));
    expect(toBasketItems({ items: tooMany })).toHaveProperty("error");
  });
});

describe("buildBasket with quantities", () => {
  const list: BasketItem[] = [
    { id: "a", label: "Arroz", query: "arroz", include: ["arroz"], qty: 2 },
    { id: "b", label: "Feijão", query: "feijão", include: ["feijao"], qty: 3 },
  ];
  const r = buildBasket(
    list,
    [
      [p("Arroz 5kg", { store: "continente", price: 30 }), p("Arroz 5kg", { store: "pingodoce", price: 26 })],
      [p("Feijão 1kg", { store: "continente", price: 6 }), p("Feijão 1kg", { store: "pingodoce", price: 7 })],
    ],
    [
      { id: "continente", name: "Continente", unavailable: false },
      { id: "pingodoce", name: "Pingo Doce", unavailable: false },
    ],
  );

  it("multiplies prices by the quantity in every total", () => {
    expect(r.total).toBe(2 * 26 + 3 * 6); // 70
    expect(r.stores.find((s) => s.store === "continente")).toMatchObject({ total: 78, combinedSameItems: 70, extra: 8 });
    expect(r.stores.find((s) => s.store === "pingodoce")).toMatchObject({ total: 73, combinedSameItems: 70, extra: 3 });
    expect(r.bestSingleStore).toBe("pingodoce");
    expect(r.savingVsBestSingle).toBe(3);
    expect(r.lines.map((l) => l.qty)).toEqual([2, 3]);
  });
});
