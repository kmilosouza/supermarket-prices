import type { UnitPrice } from "./types";

/** Parses "0,85 €", "5,10€", "1.29" into a number. */
export function parsePrice(text: string | undefined | null): number | undefined {
  if (!text) return undefined;
  const m = text.replace(/\s/g, "").match(/(\d+(?:[.,]\d+)?)/);
  if (!m) return undefined;
  const n = Number(m[1].replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

const UNIT_MAP: Record<string, string> = {
  kg: "kg",
  kgr: "kg",
  l: "L",
  lt: "L",
  ltr: "L",
  un: "un",
  unid: "un",
  uni: "un",
  emb: "un",
};

/** Parses unit prices like "0,85€/lt", "0.85 €/Lt", "1 L | 0,85 €/L". */
export function parseUnitPrice(text: string | undefined | null): UnitPrice | undefined {
  if (!text) return undefined;
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*€\s*\/\s*([a-zA-Z]+)/);
  if (!m) return undefined;
  const value = Number(m[1].replace(",", "."));
  if (!Number.isFinite(value)) return undefined;
  const raw = m[2].toLowerCase();
  return { value, unit: UNIT_MAP[raw] ?? raw };
}

export function cleanText(text: string | undefined | null): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}

export function absoluteUrl(href: string | undefined, base: string): string | undefined {
  if (!href || !href.trim()) return undefined;
  try {
    return new URL(href.trim(), base).toString();
  } catch {
    return undefined;
  }
}

/** "leite uht auchan 1l" -> "Leite Uht Auchan 1l"; leaves mixed-case text untouched. */
export function titleCaseIfLower(text: string): string {
  if (text !== text.toLowerCase()) return text;
  return text.replace(/(^|\s)(\p{L})/gu, (_, sp, ch) => sp + ch.toUpperCase());
}

const SIZE_UNITS: Record<string, { unit: string; factor: number }> = {
  kg: { unit: "kg", factor: 1 },
  g: { unit: "kg", factor: 0.001 },
  gr: { unit: "kg", factor: 0.001 },
  l: { unit: "L", factor: 1 },
  lt: { unit: "L", factor: 1 },
  cl: { unit: "L", factor: 0.01 },
  ml: { unit: "L", factor: 0.001 },
};

/**
 * Extracts a total size from text like "emb. 1 kg", "75 cl", "6 x 1 lt", "Arroz 500g".
 * Returns the amount in kg or L.
 */
export function parseSize(text: string | undefined | null): { amount: number; unit: string } | undefined {
  if (!text) return undefined;
  const m = text
    .toLowerCase()
    .match(/(?:(\d+)\s*x\s*)?(\d+(?:[.,]\d+)?)\s*(kg|gr|g|lt|l|cl|ml)(?![a-z])/);
  if (!m) return undefined;
  const count = m[1] ? Number(m[1]) : 1;
  const size = Number(m[2].replace(",", "."));
  const u = SIZE_UNITS[m[3]];
  const amount = count * size * u.factor;
  return amount > 0 ? { amount, unit: u.unit } : undefined;
}

/** Computes €/kg or €/L from a price and a size text, rounded to cents. */
export function deriveUnitPrice(price: number, ...texts: (string | undefined)[]): UnitPrice | undefined {
  for (const t of texts) {
    const size = parseSize(t);
    if (size) return { value: Math.round((price / size.amount) * 100) / 100, unit: size.unit };
  }
  return undefined;
}
