"use client";

// The user's list, kept in localStorage and shared by every component through useSyncExternalStore
// (no effect-driven state, and the server render always sees an empty list).

import { useSyncExternalStore } from "react";
import { productSize, type BasketItem } from "@/lib/basket";
import { listKey, listLabel, MAX_LIST_ITEMS, MAX_QTY, type ListItemInput, type Size } from "@/lib/list";
import type { Product, StoreId } from "@/lib/types";

export interface ListEntry {
  key: string;
  /** Set for a ticked "Produtos principais" item (matched with its own rules). */
  mainId?: string;
  query: string;
  label: string;
  size?: Size;
  qty: number;
  /** The product the user picked in a search, shown as an example. */
  example?: { name: string; store: StoreId; price: number; imageUrl?: string };
}

const STORAGE_KEY = "minha-lista:v1";
const EMPTY: ListEntry[] = [];
const listeners = new Set<() => void>();
let cache: ListEntry[] | null = null;

function read(): ListEntry[] {
  if (cache) return cache;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    cache = Array.isArray(parsed) ? (parsed as ListEntry[]).filter((e) => e && typeof e.key === "string" && typeof e.query === "string") : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: ListEntry[]) {
  cache = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Private mode or full storage: keep the list in memory only.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    cache = null; // changed in another tab
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Size used to compare a picked product across stores (kg or L only). */
function sizeOf(p: Product): Size | undefined {
  const s = productSize(p);
  return s && (s.unit === "kg" || s.unit === "L") ? { amount: s.amount, unit: s.unit } : undefined;
}

/** Key of a ticked main product. */
export const mainKey = (id: string) => `main:${id}`;

/** Key a product would have in the list when added from a search for `query`. */
export const entryKey = (query: string, p: Product) => listKey(query, sizeOf(p));

export function useShoppingList() {
  const items = useSyncExternalStore(subscribe, read, () => EMPTY);

  return {
    items,
    full: items.length >= MAX_LIST_ITEMS,
    has: (key: string) => items.some((e) => e.key === key),
    /** Adds the product picked from a search; adding the same product again increases the quantity. */
    add(query: string, p: Product) {
      const size = sizeOf(p);
      const key = listKey(query, size);
      const current = read();
      const existing = current.find((e) => e.key === key);
      if (existing) return write(current.map((e) => (e === existing ? { ...e, qty: Math.min(e.qty + 1, MAX_QTY) } : e)));
      if (current.length >= MAX_LIST_ITEMS) return;
      write([
        ...current,
        {
          key,
          query: query.trim(),
          label: listLabel(query, size),
          size,
          qty: 1,
          example: { name: p.name, store: p.store, price: p.price, imageUrl: p.imageUrl },
        },
      ]);
    },
    /** Ticks or unticks a "Produtos principais" item. */
    toggleMain(item: BasketItem) {
      const key = mainKey(item.id);
      const current = read();
      if (current.some((e) => e.key === key)) return write(current.filter((e) => e.key !== key));
      if (current.length >= MAX_LIST_ITEMS) return;
      write([...current, { key, mainId: item.id, query: item.query, label: item.label, qty: 1 }]);
    },
    setQty(key: string, qty: number) {
      write(read().map((e) => (e.key === key ? { ...e, qty: Math.min(Math.max(qty, 1), MAX_QTY) } : e)));
    },
    remove(key: string) {
      write(read().filter((e) => e.key !== key));
    },
    /** Empties the list and returns what was in it (for "Desfazer"). */
    clear(): ListEntry[] {
      const removed = read();
      write([]);
      return removed;
    },
    /** Puts back entries removed by clear(), keeping anything added since then. */
    restore(entries: ListEntry[]) {
      write(mergeRestored(read(), entries));
    },
  };
}

/**
 * Undo of "Limpar lista": the removed entries come back first; anything added since the list was
 * cleared is kept (an entry in both keeps its newer quantity). Never more than MAX_LIST_ITEMS.
 */
export function mergeRestored(current: ListEntry[], removed: ListEntry[]): ListEntry[] {
  const keys = new Set(current.map((e) => e.key));
  return [...removed.filter((e) => !keys.has(e.key)), ...current].slice(0, MAX_LIST_ITEMS);
}

/** Request body for /api/list. */
export const toRequest = (items: ListEntry[]): { items: ListItemInput[] } => ({
  items: items.map(({ mainId, query, size, qty }) => (mainId ? { id: mainId, qty } : { query, size, qty })),
});
