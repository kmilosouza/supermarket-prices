// "A minha lista": products the user picked. Each entry is turned into a basket item that matches
// the words the user searched for, in the pack size of the product they picked, so every store
// is compared on the same product.

import type { BasketItem } from "./basket";
import { mainProduct } from "./catalog";
import { normalize, queryTerms } from "./relevance";

export const MAX_LIST_ITEMS = 30;
export const MAX_QTY = 99;

export type Size = { amount: number; unit: "kg" | "L" };

/** What the client sends for each list entry: a ticked main product, or a searched one. */
export type ListItemInput =
  | { /** Id of a "Produtos principais" item. */ id: string; qty: number }
  | {
      /** The search words that define the product, e.g. "leite mimosa". */
      query: string;
      /** Pack size of the picked product; omitted when it is unknown (e.g. sold by unit). */
      size?: Size;
      qty: number;
    };

/** "Leite mimosa · 1 L" */
export function listLabel(query: string, size?: Size): string {
  const q = query.trim();
  const name = q.charAt(0).toUpperCase() + q.slice(1);
  return size ? `${name} · ${formatSize(size)}` : name;
}

/** 0.38 kg -> "380 g", 1 kg -> "1 kg", 0.9 L -> "900 ml", 1.5 L -> "1,5 L". */
export function formatSize({ amount, unit }: Size): string {
  const fmt = (n: number) => String(Math.round(n * 1000) / 1000).replace(".", ",");
  if (amount < 1) return unit === "kg" ? `${fmt(amount * 1000)} g` : `${fmt(amount * 1000)} ml`;
  return `${fmt(amount)} ${unit}`;
}

/** Identifies a list entry: same words (normalized) and same size are the same product. */
export function listKey(query: string, size?: Size): string {
  return `${queryTerms(normalize(query)).join(" ")}|${size ? `${Math.round(size.amount * 1000)}${size.unit}` : ""}`;
}

const isSize = (s: unknown): s is Size =>
  typeof s === "object" &&
  s !== null &&
  typeof (s as Size).amount === "number" &&
  Number.isFinite((s as Size).amount) &&
  (s as Size).amount > 0 &&
  (s as Size).amount <= 100 &&
  ((s as Size).unit === "kg" || (s as Size).unit === "L");

/** Validates the request body and builds the basket items. Returns an error message when invalid. */
export function toBasketItems(body: unknown): BasketItem[] | { error: string } {
  const items = (body as { items?: unknown })?.items;
  if (!Array.isArray(items) || items.length === 0) return { error: "A lista está vazia." };
  if (items.length > MAX_LIST_ITEMS) return { error: `A lista pode ter no máximo ${MAX_LIST_ITEMS} produtos.` };

  const out: BasketItem[] = [];
  const seen = new Set<string>();
  for (const [i, raw] of items.entries()) {
    const { id, query, size, qty } = (raw ?? {}) as { id?: unknown; query?: unknown; size?: unknown; qty?: unknown };
    const q = Number.isInteger(qty) ? Math.min(Math.max(qty as number, 1), MAX_QTY) : 1;

    if (id !== undefined) {
      const main = typeof id === "string" ? mainProduct(id) : undefined;
      if (!main) return { error: `Produto ${i + 1}: produto desconhecido.` };
      if (seen.has(main.id)) continue; // ticked twice: keep the first
      seen.add(main.id);
      out.push({ ...main, qty: q });
      continue;
    }

    if (typeof query !== "string" || query.trim().length < 2 || query.length > 100) {
      return { error: `Produto ${i + 1}: pesquisa inválida.` };
    }
    if (size !== undefined && !isSize(size)) return { error: `Produto ${i + 1}: tamanho inválido.` };
    out.push({
      id: `item-${i}`,
      label: listLabel(query, size),
      query: query.trim(),
      include: [query.trim()],
      matchBrand: true,
      size: size ? { min: size.amount, max: size.amount, unit: size.unit } : undefined,
      qty: q,
    });
  }
  return out;
}
