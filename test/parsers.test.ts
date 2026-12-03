import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseAuchan } from "../src/lib/stores/auchan";
import { parseContinente } from "../src/lib/stores/continente";
import { parsePingoDoce } from "../src/lib/stores/pingodoce";
import { deriveUnitPrice, parsePrice, parseSize, parseUnitPrice } from "../src/lib/parse";

const fixture = (name: string) => readFileSync(join(__dirname, "fixtures", name), "utf8");

describe("parse helpers", () => {
  it("parses prices", () => {
    expect(parsePrice("5,10€")).toBe(5.1);
    expect(parsePrice(" 0,85 € ")).toBe(0.85);
    expect(parsePrice("1.29")).toBe(1.29);
    expect(parsePrice("")).toBeUndefined();
  });
  it("parses unit prices", () => {
    expect(parseUnitPrice("0,85€/lt")).toEqual({ value: 0.85, unit: "L" });
    expect(parseUnitPrice("0.85 €/Lt")).toEqual({ value: 0.85, unit: "L" });
    expect(parseUnitPrice("1 L | 0,85 €/L")).toEqual({ value: 0.85, unit: "L" });
    expect(parseUnitPrice("12,99 €/Kg")).toEqual({ value: 12.99, unit: "kg" });
  });
});

describe("size and derived unit price", () => {
  it("parses sizes", () => {
    expect(parseSize("emb. 1 kg")).toEqual({ amount: 1, unit: "kg" });
    expect(parseSize("emb. 75 cl")).toEqual({ amount: 0.75, unit: "L" });
    expect(parseSize("emb. 6 x 1 lt")).toEqual({ amount: 6, unit: "L" });
    expect(parseSize("Arroz Agulha 500g")).toEqual({ amount: 0.5, unit: "kg" });
    expect(parseSize("Azeite Virgem Extra Auchan 750 Ml")).toEqual({ amount: 0.75, unit: "L" });
    expect(parseSize("Bolachas Maria")).toBeUndefined();
    expect(parseSize("Pack 6 Iogurtes")).toBeUndefined();
  });
  it("derives unit price from quantity, then name", () => {
    expect(deriveUnitPrice(1.25, "emb. 1 kg")).toEqual({ value: 1.25, unit: "kg" });
    expect(deriveUnitPrice(4.29, undefined, "Azeite 750 Ml")).toEqual({ value: 5.72, unit: "L" });
    expect(deriveUnitPrice(1, undefined, "Sem tamanho")).toBeUndefined();
  });
});

describe("store parsers (search: leite)", () => {
  it("Continente", () => {
    const p = parseContinente(fixture("cont.html"));
    expect(p).toHaveLength(12);
    expect(p[0]).toMatchObject({
      store: "continente",
      id: "8504295",
      name: "Leite UHT Meio Gordo Continente",
      brand: "Continente",
      price: 5.1,
      unitPrice: { value: 0.85, unit: "L" },
      quantity: "emb. 6 x 1 lt",
      url: "https://www.continente.pt/produto/leite-uht-meio-gordo-continente-8504295.html",
    });
    expect(p[0].imageUrl).toMatch(/^https:\/\/www\.continente\.pt\/dw\/image/);
  });

  it("Auchan", () => {
    const p = parseAuchan(fixture("auchan.html"));
    expect(p).toHaveLength(12);
    expect(p[0]).toMatchObject({
      store: "auchan",
      id: "3010403",
      price: 0.85,
      unitPrice: { value: 0.85, unit: "L" },
      url: "https://www.auchan.pt/pt/alimentacao/produtos-lacteos/leites/leite-uht/leite-uht-auchan-meio-gordo-1l/3010403.html",
    });
    expect(p[0].name).toBe("Leite Uht Auchan Meio Gordo 1l");
    expect(p[0].imageUrl).toMatch(/^https:\/\/www\.auchan\.pt\/dw\/image/);
  });

  it("Pingo Doce", () => {
    const p = parsePingoDoce(fixture("pd.html"));
    expect(p).toHaveLength(12);
    expect(p[0]).toMatchObject({
      store: "pingodoce",
      id: "48150",
      name: "Leite UHT Meio Gordo",
      brand: "Pingo Doce",
      price: 0.85,
      unitPrice: { value: 0.85, unit: "L" },
      quantity: "1 L",
    });
    const promo = p.find((x) => x.listPrice);
    expect(promo).toMatchObject({ price: 0.9, listPrice: 1 });
  });
});
