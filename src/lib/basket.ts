// "Cabaz básico": a fixed list of staple items. For each one we search every store, keep only
// products that really are that item in the expected pack size, and compare:
// - the combined basket (each item where it is cheapest), and
// - the basket bought entirely in each store.

import { parseSize } from "./parse";
import { relevance } from "./relevance";
import type { Product, StoreId } from "./types";

export interface BasketItem {
  id: string;
  /** Shown to the user, e.g. "Arroz agulha 1 kg". */
  label: string;
  /** What we send to each store's search. */
  query: string;
  /** Every one of these words must appear in the product name (or brand, with `matchBrand`). */
  include: string[];
  /** Products containing any of these words are rejected (e.g. "integral" for white rice). */
  exclude?: string[];
  /** Accepted pack size, in kg or L. Without it, any size (or none) is accepted. */
  size?: { min: number; max: number; unit: "kg" | "L" };
  /** Also look for the include words in the brand (user lists: "leite ninho", "café pilão"). */
  matchBrand?: boolean;
  /** How many units are bought; prices are multiplied by it in the totals. Default 1. */
  qty?: number;
}

export const BASKET_ITEMS: BasketItem[] = [
  {
    id: "leite",
    label: "Leite UHT meio-gordo 1 L",
    query: "leite uht meio gordo",
    include: ["leite", "meio", "gordo"],
    exclude: ["lactose", "chocolate", "achocolatado", "vegetal", "bebida", "condensado", "po", "proteina", "biologico", "bio"],
    size: { min: 1, max: 1, unit: "L" },
  },
  {
    id: "arroz",
    label: "Arroz agulha 1 kg",
    query: "arroz agulha 1kg",
    include: ["arroz", "agulha"],
    exclude: ["integral", "vaporizado", "basmati", "carolino", "thai", "saqueta", "saquetas", "micro", "biologico", "bio"],
    size: { min: 1, max: 1, unit: "kg" },
  },
  {
    id: "esparguete",
    label: "Esparguete 500 g",
    query: "esparguete 500g",
    include: ["esparguete"],
    exclude: ["integral", "fresco", "sem gluten", "biologico", "bio", "leguminosas"],
    size: { min: 0.5, max: 0.5, unit: "kg" },
  },
  {
    id: "azeite",
    label: "Azeite virgem extra 750 ml",
    query: "azeite virgem extra 75cl",
    include: ["azeite", "virgem", "extra"],
    exclude: ["spray", "aromatizado", "alho", "malagueta", "limao", "ervas", "biologico", "bio"],
    size: { min: 0.75, max: 0.75, unit: "L" },
  },
  {
    id: "oleo",
    label: "Óleo alimentar 1 L",
    query: "óleo alimentar 1l",
    include: ["oleo"],
    exclude: ["coco", "sesamo", "amendoim", "bebe", "spray", "atum", "sardinha", "fritadeira"],
    size: { min: 1, max: 1, unit: "L" },
  },
  {
    id: "acucar",
    label: "Açúcar branco 1 kg",
    query: "açúcar branco 1kg",
    include: ["acucar"],
    exclude: ["mascavado", "amarelo", "po", "cubos", "confeiteiro", "baunilha", "stevia", "coco", "sticks", "saquetas", "biologico", "bio"],
    size: { min: 1, max: 1, unit: "kg" },
  },
  {
    id: "farinha",
    label: "Farinha de trigo 1 kg",
    query: "farinha trigo 1kg",
    include: ["farinha", "trigo"],
    exclude: ["integral", "espelta", "sarraceno", "biologico", "bio", "pizza", "pao", "papa", "infantil", "lactea"],
    size: { min: 1, max: 1, unit: "kg" },
  },
  {
    id: "atum",
    label: "Atum em óleo (lata ~120 g)",
    query: "atum em óleo lata",
    include: ["atum"],
    exclude: ["natural", "salada", "pate", "azeite", "molho", "tomate", "picante", "ventresca"],
    // One can: ~110–120 g gross, or 72–85 g drained (Pingo Doce lists the drained weight).
    size: { min: 0.07, max: 0.13, unit: "kg" },
  },
  {
    id: "cafe",
    label: "Café moído 250 g",
    query: "café moído 250g",
    include: ["cafe"],
    exclude: ["soluvel", "capsula", "capsulas", "grao", "descafeinado", "cevada", "mistura", "pastilha", "pastilhas"],
    size: { min: 0.25, max: 0.25, unit: "kg" },
  },
  {
    id: "manteiga",
    label: "Manteiga 250 g",
    query: "manteiga 250g",
    include: ["manteiga"],
    exclude: ["amendoim", "cacau", "barrar", "alho", "ervas", "bolacha", "bolachas", "ghee", "biologico", "bio"],
    size: { min: 0.25, max: 0.25, unit: "kg" },
  },
  {
    id: "bolacha",
    label: "Bolacha Maria 200 g",
    query: "bolacha maria 200g",
    include: ["bolacha", "maria"],
    exclude: ["integral", "chocolate", "torrada", "sem acucar"],
    size: { min: 0.2, max: 0.2, unit: "kg" },
  },
  {
    id: "sal",
    // In Portugal 1 kg packs are coarse salt; fine salt is mostly sold in 250 g.
    label: "Sal grosso 1 kg",
    query: "sal grosso 1kg",
    include: ["sal", "grosso"],
    exclude: ["himalaias", "rosa", "iodado", "flor", "ervas", "aromatico", "aromatizado", "moinho", "biologico", "bio"],
    size: { min: 1, max: 1, unit: "kg" },
  },
];

/**
 * Pack size: from the store's quantity field ("1 L", "emb. 1 kg"), else the name ("… 1l"),
 * else the product URL slug ("…-1kg").
 */
export function productSize(p: Pick<Product, "name" | "url" | "quantity">) {
  return (
    parseSize(p.quantity) ?? parseSize(p.name) ?? parseSize(decodeURIComponent(p.url).replace(/[-_/]+/g, " "))
  );
}

// Basket items match the name only: a brand like "Café do Ponto" must not make a cornmeal count as coffee.
const hasAll = (words: string[], p: Product, brand?: string) => relevance(words.join(" "), p.name, brand) >= 1;
const hasAny = (words: string[], p: Product) => words.some((w) => relevance(w, p.name) >= 1);

/** Whether a product really is this basket item in an accepted pack size. */
export function matchesItem(item: BasketItem, p: Product): boolean {
  if (!hasAll(item.include, p, item.matchBrand ? p.brand : undefined)) return false;
  if (item.exclude && hasAny(item.exclude, p)) return false;
  if (!item.size) return true;
  const size = productSize(p);
  if (!size || size.unit !== item.size.unit) return false;
  const tolerance = 0.005; // rounding, e.g. 0.9 L written as 900ml
  return size.amount >= item.size.min - tolerance && size.amount <= item.size.max + tolerance;
}

export interface BasketLine {
  item: Pick<BasketItem, "id" | "label">;
  /** Units bought (prices in totals are multiplied by it). */
  qty: number;
  /** Cheapest matching product, or undefined when no store has it. */
  product?: Product;
  /** How many matching products were compared, across all stores. */
  compared: number;
}

/** The basket bought entirely in one store. `products` is aligned with `BasketResult.lines`. */
export interface StoreBasket {
  store: StoreId;
  storeName: string;
  /** Cheapest matching product of each item in this store (null when the store doesn't have it). */
  products: (Product | null)[];
  /** Sum of the items this store has (price × quantity). */
  total: number;
  found: number;
  /** Whether the store has every item that can be bought somewhere (items found nowhere are ignored). */
  complete: boolean;
  /** The store could not be searched for at least one item, so its basket may be incomplete. */
  unavailable: boolean;
  /** What the same items cost when each is bought in the cheapest store (the fair comparison). */
  combinedSameItems: number;
  /** How much more this store costs than combining stores, for the same items (>= 0). */
  extra: number;
}

export interface BasketResult {
  /** Combined basket: each item from the store where it is cheapest. */
  lines: BasketLine[];
  /** Sum of the cheapest prices (× quantity) of the items that were found. */
  total: number;
  found: number;
  /** The basket in each store, cheapest complete store first. */
  stores: StoreBasket[];
  /** Cheapest store that has every item (if any). */
  bestSingleStore?: StoreId;
  /** How much combining stores saves compared with the best single store. */
  savingVsBestSingle?: number;
  /** Stores that could not be searched for at least one item. */
  unavailableStores: string[];
  generatedAt: string;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

const cheapest = (products: Product[]) =>
  products.reduce<Product | undefined>((best, p) => (!best || p.price < best.price ? p : best), undefined);

/** Picks the cheapest matching product for an item from all the stores' results. */
export function pickCheapest(item: BasketItem, products: Product[]): BasketLine {
  const matches = products.filter((p) => matchesItem(item, p));
  return { item: { id: item.id, label: item.label }, qty: item.qty ?? 1, product: cheapest(matches), compared: matches.length };
}

export interface StoreInfo {
  id: StoreId;
  name: string;
  /** True when the store failed for at least one item search. */
  unavailable: boolean;
}

/**
 * Builds the combined basket and each store's basket from the products found for each item.
 * `productsPerItem[i]` holds every product returned (by all stores) when searching `items[i]`.
 */
export function buildBasket(
  items: BasketItem[],
  productsPerItem: Product[][],
  stores: StoreInfo[],
  now = new Date(),
): BasketResult {
  const matchesPerItem = items.map((item, i) => productsPerItem[i].filter((p) => matchesItem(item, p)));
  const lines: BasketLine[] = items.map((item, i) => ({
    item: { id: item.id, label: item.label },
    qty: item.qty ?? 1,
    product: cheapest(matchesPerItem[i]),
    compared: matchesPerItem[i].length,
  }));

  const storeBaskets: StoreBasket[] = stores.map((s) => {
    const products = matchesPerItem.map((matches) => cheapest(matches.filter((p) => p.store === s.id)) ?? null);
    const has = products.map((p) => p !== null);
    const total = round2(products.reduce((sum, p, i) => sum + (p ? p.price * lines[i].qty : 0), 0));
    const combinedSameItems = round2(lines.reduce((sum, l, i) => sum + (has[i] ? l.product!.price * l.qty : 0), 0));
    const found = has.filter(Boolean).length;
    return {
      store: s.id,
      storeName: s.name,
      products,
      total,
      found,
      // Items that no store has are left out: they can't be bought anywhere, so they don't count against a store.
      complete: lines.every((l, i) => !l.product || has[i]),
      unavailable: s.unavailable,
      combinedSameItems,
      extra: round2(Math.max(0, total - combinedSameItems)),
    };
  });

  // Complete stores first (cheapest first), then by number of items found, then by total.
  storeBaskets.sort((a, b) => Number(b.complete) - Number(a.complete) || b.found - a.found || a.total - b.total);

  const best = storeBaskets.find((s) => s.complete && !s.unavailable);
  const total = round2(lines.reduce((sum, l) => sum + (l.product ? l.product.price * l.qty : 0), 0));
  return {
    lines,
    total,
    found: lines.filter((l) => l.product).length,
    stores: storeBaskets,
    bestSingleStore: best?.store,
    savingVsBestSingle: best ? round2(best.total - total) : undefined,
    unavailableStores: stores.filter((s) => s.unavailable).map((s) => s.name),
    generatedAt: now.toISOString(),
  };
}
