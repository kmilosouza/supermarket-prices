import { describe, expect, it } from "vitest";
import { BASKET_ITEMS, buildBasket, matchesItem, pickCheapest, productSize, type BasketItem, type StoreInfo } from "../src/lib/basket";
import type { Product } from "../src/lib/types";

const item = (id: string) => BASKET_ITEMS.find((i) => i.id === id)!;

const p = (name: string, over: Partial<Product> = {}): Product => ({
  store: "continente",
  id: name,
  name,
  price: 1,
  url: "https://example.test/produto/x",
  relevance: 1,
  ...over,
});

describe("cabaz básico items", () => {
  it("has unique ids and valid size ranges", () => {
    expect(new Set(BASKET_ITEMS.map((i) => i.id)).size).toBe(BASKET_ITEMS.length);
    for (const i of BASKET_ITEMS) expect(i.size!.min).toBeLessThanOrEqual(i.size!.max);
  });
});

describe("productSize", () => {
  it("prefers the store's quantity field", () => {
    expect(productSize(p("Arroz Agulha Continente", { quantity: "emb. 1 kg" }))).toEqual({ amount: 1, unit: "kg" });
    expect(productSize(p("Leite UHT Meio Gordo", { quantity: "1 L" }))).toEqual({ amount: 1, unit: "L" });
  });

  it("counts multipacks as the whole pack", () => {
    expect(productSize(p("Leite UHT Meio Gordo Mimosa", { quantity: "emb. 6 x 1 lt" }))).toEqual({ amount: 6, unit: "L" });
  });

  it("falls back to the name", () => {
    expect(productSize(p("Leite Uht Auchan Meio Gordo 1l"))).toEqual({ amount: 1, unit: "L" });
  });
});

describe("matchesItem", () => {
  it("accepts the right product in the right size", () => {
    expect(matchesItem(item("leite"), p("Leite UHT Meio Gordo", { quantity: "1 L" }))).toBe(true);
    expect(matchesItem(item("azeite"), p("Azeite Virgem Extra Continente", { quantity: "emb. 75 cl" }))).toBe(true);
    expect(matchesItem(item("farinha"), p("Farinha de Trigo T55 Sem Fermento Continente", { quantity: "emb. 1 kg" }))).toBe(true);
    expect(matchesItem(item("sal"), p("Sal Marinho Grosso Ibersal", { quantity: "emb. 1 kg" }))).toBe(true);
  });

  it("accepts a can of tuna by gross or drained weight", () => {
    expect(matchesItem(item("atum"), p("Atum em Óleo Pitéu", { quantity: "emb. 110 gr (peso escorrido 72 gr)" }))).toBe(true);
    expect(matchesItem(item("atum"), p("Atum Posta em Óleo", { quantity: "0.072 Kg" }))).toBe(true);
    expect(matchesItem(item("atum"), p("Atum em Óleo Tritão", { quantity: "emb. 385 gr (peso escorrido 250 gr)" }))).toBe(false);
  });

  it("rejects other sizes, including multipacks", () => {
    expect(matchesItem(item("leite"), p("Leite UHT Meio Gordo Continente", { quantity: "emb. 6 x 1 lt" }))).toBe(false);
    expect(matchesItem(item("oleo"), p("Óleo Alimentar Frigi", { quantity: "emb. 2 lt" }))).toBe(false);
    expect(matchesItem(item("bolacha"), p("Bolacha Maria Pack 4", { quantity: "0.8 Kg" }))).toBe(false);
  });

  it("rejects excluded variants", () => {
    expect(matchesItem(item("arroz"), p("Arroz Agulha Integral Cigala", { quantity: "emb. 1 kg" }))).toBe(false);
    expect(matchesItem(item("esparguete"), p("Massa Esparguete Continente Bio", { quantity: "emb. 500 gr" }))).toBe(false);
    expect(matchesItem(item("cafe"), p("Café Moído Descafeinado Continente", { quantity: "emb. 250 gr" }))).toBe(false);
    expect(matchesItem(item("acucar"), p("Açúcar Branco 125 Saquetas Sidul", { quantity: "emb. 1 kg" }))).toBe(false);
    expect(matchesItem(item("sal"), p("Sal Rosa dos Himalaias Grosso Origens Bio", { quantity: "emb. 1 kg" }))).toBe(false);
    expect(matchesItem(item("farinha"), p("Papa Infantil Farinha Láctea Trigo", { quantity: "1 Kg" }))).toBe(false);
  });

  it("rejects products whose size is unknown", () => {
    expect(matchesItem(item("manteiga"), p("Manteiga com Sal", { quantity: "0.25 Un" }))).toBe(false);
  });
});

describe("pickCheapest", () => {
  const arroz: BasketItem = item("arroz");

  it("picks the cheapest matching product across stores", () => {
    const line = pickCheapest(arroz, [
      p("Arroz Agulha Continente", { price: 1.15, quantity: "emb. 1 kg" }),
      p("Arroz Agulha Europa", { price: 1.09, store: "pingodoce", quantity: "1 Kg" }),
      p("Arroz Agulha 5kg", { price: 0.5 }), // wrong size, cheaper: ignored
      p("Arroz Carolino 1kg", { price: 0.4 }), // wrong product: ignored
    ]);
    expect(line.product?.name).toBe("Arroz Agulha Europa");
    expect(line.compared).toBe(2);
  });

  it("reports items that were not found", () => {
    expect(pickCheapest(arroz, [p("Massa Esparguete 500g")])).toEqual({ item: { id: "arroz", label: arroz.label }, qty: 1, product: undefined, compared: 0 });
  });
});

describe("buildBasket: comparing stores", () => {
  const items = [item("arroz"), item("azeite"), item("sal")];
  const stores: StoreInfo[] = [
    { id: "continente", name: "Continente", unavailable: false },
    { id: "pingodoce", name: "Pingo Doce", unavailable: false },
    { id: "auchan", name: "Auchan", unavailable: false },
  ];
  // Prices: arroz CO 1.15 / PD 1.09, azeite CO 3.65 / PD 3.85, sal CO 0.35 / PD 0.29 / AU 0.25
  const productsPerItem = [
    [
      p("Arroz Agulha 1kg", { store: "continente", price: 1.15 }),
      p("Arroz Agulha Europa 1kg", { store: "pingodoce", price: 1.09 }),
    ],
    [
      p("Azeite Virgem Extra 75cl", { store: "continente", price: 3.65 }),
      p("Azeite Virgem Extra Gallo 75cl", { store: "pingodoce", price: 4.29 }),
      p("Azeite Virgem Extra 75cl", { store: "pingodoce", price: 3.85 }),
    ],
    [
      p("Sal Grosso 1kg", { store: "continente", price: 0.35 }),
      p("Sal Grosso 1kg", { store: "pingodoce", price: 0.29 }),
      p("Sal Marinho Grosso 1kg", { store: "auchan", price: 0.25 }),
    ],
  ];
  const r = buildBasket(items, productsPerItem, stores, new Date("2026-12-03T12:00:00Z"));
  const byStore = (id: string) => r.stores.find((s) => s.store === id)!;

  it("combines the cheapest item of each store", () => {
    expect(r.lines.map((l) => [l.item.id, l.product?.store, l.product?.price])).toEqual([
      ["arroz", "pingodoce", 1.09],
      ["azeite", "continente", 3.65],
      ["sal", "auchan", 0.25],
    ]);
    expect(r).toMatchObject({ total: 4.99, found: 3, generatedAt: "2026-12-03T12:00:00.000Z" });
  });

  it("builds each store's basket with its own cheapest product per item", () => {
    expect(byStore("continente")).toMatchObject({ total: 5.15, found: 3, complete: true });
    expect(byStore("pingodoce")).toMatchObject({ total: 5.23, found: 3, complete: true });
    expect(byStore("pingodoce").products.map((x) => x?.price)).toEqual([1.09, 3.85, 0.29]);
    expect(byStore("auchan")).toMatchObject({ total: 0.25, found: 1, complete: false });
    expect(byStore("auchan").products.map((x) => x?.price ?? null)).toEqual([null, null, 0.25]);
  });

  it("compares each store with combining stores for the same items", () => {
    expect(byStore("continente")).toMatchObject({ combinedSameItems: 4.99, extra: 0.16 });
    expect(byStore("pingodoce")).toMatchObject({ combinedSameItems: 4.99, extra: 0.24 });
    // Auchan only has salt, which is cheapest there: nothing to save on that item.
    expect(byStore("auchan")).toMatchObject({ combinedSameItems: 0.25, extra: 0 });
  });

  it("lists complete stores first, cheapest first", () => {
    expect(r.stores.map((s) => s.store)).toEqual(["continente", "pingodoce", "auchan"]);
  });

  it("names the best single store and the saving of combining", () => {
    expect(r.bestSingleStore).toBe("continente");
    expect(r.savingVsBestSingle).toBe(0.16);
  });

  it("never picks a store that failed as the best single store", () => {
    const failing = stores.map((s) => (s.id === "continente" ? { ...s, unavailable: true } : s));
    const r2 = buildBasket(items, productsPerItem, failing);
    expect(r2.bestSingleStore).toBe("pingodoce");
    expect(r2.savingVsBestSingle).toBe(0.24);
    expect(r2.unavailableStores).toEqual(["Continente"]);
  });

  it("ignores items that no store has when picking the best single store", () => {
    // Nobody sells azeite: Continente still has everything that can be bought.
    const r3 = buildBasket(items, [productsPerItem[0], [], productsPerItem[2]], stores);
    expect(r3.found).toBe(2);
    expect(r3.bestSingleStore).toBe("pingodoce"); // 1.09 + 0.29 beats 1.15 + 0.35
    expect(r3.savingVsBestSingle).toBe(0.04); // vs 1.09 + 0.25
  });

  it("has no best single store when none has every item", () => {
    const arroz = productsPerItem[0].filter((x) => x.store !== "pingodoce");
    const azeite = productsPerItem[1].filter((x) => x.store !== "continente");
    const r4 = buildBasket(items, [arroz, azeite, productsPerItem[2]], stores);
    expect(r4.found).toBe(3);
    expect(r4.bestSingleStore).toBeUndefined();
    expect(r4.savingVsBestSingle).toBeUndefined();
  });
});
