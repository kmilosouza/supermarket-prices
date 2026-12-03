"use client";

import { useState } from "react";
import type { BasketResult } from "@/lib/basket";
import { MAX_LIST_ITEMS, MAX_QTY } from "@/lib/list";
import { isFullMatch } from "@/lib/relevance";
import type { Product, SearchResponse } from "@/lib/types";
import { Alert, ComparisonSkeleton, ComparisonView, SidePanel } from "./Comparison";
import { CheckIcon, ListIcon, MinusIcon, PlusIcon, SearchIcon, TrashIcon } from "./icons";
import { entryKey, toRequest, useShoppingList, type ListEntry } from "./shopping-list";
import { eur, STORE_STYLE } from "./stores";

const MAX_RESULTS = 12;

type ShoppingList = ReturnType<typeof useShoppingList>;

/** Signature of what was compared, to know when the result no longer matches the list. */
const signature = (items: ListEntry[]) => items.map((e) => `${e.key}x${e.qty}`).join(",");

/** "A minha lista": search products, build a list, then compare its cost per store and combined. */
export function ListPanel({ open, onClose, list }: { open: boolean; onClose: () => void; list: ShoppingList }) {
  const [view, setView] = useState<"edit" | "result">("edit");
  const [result, setResult] = useState<{ sig: string; data: BasketResult } | null>(null);
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);

  const sig = signature(list.items);
  const upToDate = result?.sig === sig;

  async function compare() {
    setView("result");
    if (upToDate || list.items.length === 0) return;
    setComparing(true);
    setCompareError(null);
    try {
      const res = await fetch("/api/list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toRequest(list.items)),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Não foi possível comparar a lista agora.");
      setResult({ sig, data: body });
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : "Não foi possível comparar a lista agora.");
    } finally {
      setComparing(false);
    }
  }

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title="A minha lista"
      subtitle="Monte a sua lista e veja quanto custa em cada supermercado, e combinando"
      icon={<ListIcon className="h-5 w-5" />}
    >
      {view === "edit" ? (
        <>
          <ProductSearch list={list} />
          <ListEditor list={list} />
          {list.items.length > 0 && (
            <div className="sticky bottom-0 -mx-6 mt-6 border-t border-stone-200 bg-stone-50 px-6 py-4 dark:border-stone-800 dark:bg-stone-950">
              <button
                onClick={compare}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-lg font-bold text-white shadow-sm transition hover:bg-emerald-700"
              >
                Comparar preços
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-semibold">
                  {list.items.length} {list.items.length === 1 ? "produto" : "produtos"}
                </span>
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <button
            onClick={() => setView("edit")}
            className="mb-4 text-sm font-semibold text-emerald-700 hover:text-emerald-900 dark:text-emerald-400 dark:hover:text-emerald-300"
          >
            ← Editar lista
          </button>
          {comparing && <ComparisonSkeleton rows={Math.min(list.items.length, 8)} />}
          {compareError && <Alert tone="error">{compareError}</Alert>}
          {!comparing && result && <ComparisonView data={result.data} />}
        </>
      )}
    </SidePanel>
  );
}

/** Search box: shows matching products from every store, each one can be added to the list. */
function ProductSearch({ list }: { list: ShoppingList }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<{ query: string; products: Product[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    const q = text.trim();
    if (q.length < 2) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const body: SearchResponse & { error?: string } = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Erro na pesquisa");
      const products = body.results
        .flatMap((r) => r.products)
        .filter((p) => isFullMatch(p.relevance))
        .sort((a, b) => a.price - b.price)
        .slice(0, MAX_RESULTS);
      setFound({ query: q, products });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro na pesquisa");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section>
      <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Adicionar produtos</h3>
      <form onSubmit={search} role="search" className="mt-2 flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Pesquisar produto para a lista</span>
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ex.: leite mimosa, azeite gallo"
            className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-stone-700 dark:bg-stone-900"
          />
        </label>
        <button
          type="submit"
          disabled={loading || text.trim().length < 2}
          className="rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? "A pesquisar…" : "Pesquisar"}
        </button>
      </form>

      {error && (
        <div className="mt-3">
          <Alert tone="error">{error}</Alert>
        </div>
      )}

      {found && (
        <div className="mt-3">
          {found.products.length === 0 ? (
            <p className="text-sm text-stone-500">Nenhum produto encontrado para “{found.query}”. Tente outras palavras.</p>
          ) : (
            <>
              <p className="mb-2 text-xs text-stone-500">
                Escolha o produto: a lista compara as palavras “{found.query}” no tamanho de embalagem escolhido em todos os
                supermercados.
              </p>
              <ul className="max-h-80 divide-y divide-stone-100 overflow-y-auto rounded-2xl bg-white ring-1 ring-stone-200 dark:divide-stone-800 dark:bg-stone-900 dark:ring-stone-800">
                {found.products.map((p) => (
                  <SearchResult key={`${p.store}:${p.id}`} p={p} query={found.query} list={list} />
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function SearchResult({ p, query, list }: { p: Product; query: string; list: ShoppingList }) {
  const store = STORE_STYLE[p.store];
  const inList = list.has(entryKey(query, p));
  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white p-1">
        {p.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- remote store images, no optimization needed
          <img src={p.imageUrl} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-medium leading-snug">{p.name}</p>
        <p className="mt-1 flex items-center gap-1.5 text-xs">
          <span className={`rounded px-1.5 py-px text-[10px] font-semibold ${store.badge}`}>{store.label}</span>
          <span className="text-stone-500">{eur.format(p.price)}</span>
        </p>
      </div>
      <AddButton inList={inList} disabled={!inList && list.full} onClick={() => list.add(query, p)} />
    </li>
  );
}

/** "Adicionar" / "Na lista" button, shared by the list panel and the search results. */
export function AddButton({ inList, disabled, onClick, compact }: { inList: boolean; disabled?: boolean; onClick: () => void; compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={disabled ? `A lista pode ter até ${MAX_LIST_ITEMS} produtos` : inList ? "Na lista: clique para juntar mais um" : "Adicionar à minha lista"}
      aria-label={inList ? "Na lista: juntar mais um" : "Adicionar à minha lista"}
      className={`flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
        inList
          ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-900 dark:text-emerald-100"
          : "bg-emerald-600 text-white hover:bg-emerald-700"
      }`}
    >
      {inList ? <CheckIcon className="h-3.5 w-3.5" /> : <PlusIcon className="h-3.5 w-3.5" />}
      {!compact && (inList ? "Na lista" : "Adicionar")}
    </button>
  );
}

/** The list itself: quantity and removal of each product. */
function ListEditor({ list }: { list: ShoppingList }) {
  return (
    <section className="mt-8">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          A sua lista {list.items.length > 0 && <span className="text-stone-400">({list.items.length})</span>}
        </h3>
        {list.items.length > 0 && (
          <button onClick={list.clear} className="text-xs font-medium text-stone-500 hover:text-red-700">
            Limpar lista
          </button>
        )}
      </div>

      {list.items.length === 0 ? (
        <p className="mt-2 rounded-2xl border-2 border-dashed border-stone-200 px-4 py-8 text-center text-sm text-stone-500 dark:border-stone-800">
          A sua lista está vazia. Pesquise um produto acima, ou use o botão <strong>+</strong> nos resultados da pesquisa.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-stone-100 rounded-2xl bg-white ring-1 ring-stone-200 dark:divide-stone-800 dark:bg-stone-900 dark:ring-stone-800">
          {list.items.map((e) => (
            <li key={e.key} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-tight">{e.label}</p>
                <p className="mt-0.5 truncate text-xs text-stone-500" title={e.example.name}>
                  ex.: {e.example.name}
                </p>
              </div>
              <div className="flex items-center rounded-lg ring-1 ring-stone-200 dark:ring-stone-700">
                <button
                  onClick={() => list.setQty(e.key, e.qty - 1)}
                  disabled={e.qty <= 1}
                  aria-label={`Diminuir quantidade de ${e.label}`}
                  className="p-1.5 text-stone-500 transition hover:text-stone-900 disabled:opacity-30 dark:hover:text-white"
                >
                  <MinusIcon className="h-3.5 w-3.5" />
                </button>
                <span className="w-7 text-center text-sm font-semibold tabular-nums" aria-label="Quantidade">
                  {e.qty}
                </span>
                <button
                  onClick={() => list.setQty(e.key, e.qty + 1)}
                  disabled={e.qty >= MAX_QTY}
                  aria-label={`Aumentar quantidade de ${e.label}`}
                  className="p-1.5 text-stone-500 transition hover:text-stone-900 disabled:opacity-30 dark:hover:text-white"
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                </button>
              </div>
              <button
                onClick={() => list.remove(e.key)}
                aria-label={`Remover ${e.label}`}
                className="rounded-lg p-1.5 text-stone-400 transition hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
