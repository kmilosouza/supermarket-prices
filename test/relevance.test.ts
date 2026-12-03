import { describe, expect, it } from "vitest";
import { isFullMatch, normalize, queryTerms, relevance } from "../src/lib/relevance";

describe("relevance", () => {
  it("normalizes accents, case and sizes", () => {
    expect(normalize("Leite em Pó GORDO")).toBe("leite em po gordo");
    expect(normalize("Arroz 1 Kg")).toBe("arroz 1kg");
  });

  it("drops stopwords but keeps 'sem'", () => {
    expect(queryTerms("leite em pó")).toEqual(["leite", "po"]);
    expect(queryTerms("leite sem lactose")).toEqual(["leite", "sem", "lactose"]);
  });

  it("requires every term for a full match (leite nido)", () => {
    expect(isFullMatch(relevance("leite nido", "Leite em Pó Gordo +3A Nido", "Nido"))).toBe(true);
    expect(isFullMatch(relevance("leite nido", "Leite Em Pó Nestlé Nido 680g"))).toBe(true);
    expect(relevance("leite nido", "Leite UHT Meio Gordo", "Pingo Doce")).toBe(0.5);
  });

  it("expands store abbreviations", () => {
    expect(normalize("Leite S/lactose Gresso M/gordo 6x1l")).toBe("leite sem lactose gresso meio gordo 6x1l");
    expect(normalize("Refrigerante C/gas")).toBe("refrigerante com gas");
    expect(isFullMatch(relevance("leite sem lactose", "Leite Mimosa Uht Especial 0% Lactose Meio Gordo 1l"))).toBe(true);
    expect(isFullMatch(relevance("leite meio gordo", "Leite S/lactose Gresso M/gordo 6x1l"))).toBe(true);
  });

  it("matches the brand field", () => {
    expect(isFullMatch(relevance("leite mimosa", "Leite UHT Meio Gordo", "Mimosa"))).toBe(true);
  });

  it("ignores accents and plural forms", () => {
    expect(isFullMatch(relevance("feijao", "Feijão Encarnado"))).toBe(true);
    expect(isFullMatch(relevance("bolacha maria", "Bolachas Maria"))).toBe(true);
    expect(isFullMatch(relevance("ovos", "Ovo Classe M"))).toBe(true);
  });

  it("matches word prefixes for longer terms", () => {
    expect(isFullMatch(relevance("chocola", "Leite Achocolatado"))).toBe(false);
    expect(isFullMatch(relevance("achoc", "Leite Achocolatado"))).toBe(true);
  });

  it("does not match short terms inside other words", () => {
    expect(isFullMatch(relevance("ovo", "Ovomaltine"))).toBe(false);
  });

  it("gives a bonus to exact phrases", () => {
    expect(relevance("meio gordo", "Leite Meio Gordo")).toBeGreaterThan(relevance("meio gordo", "Gordo e Meio"));
  });
});
