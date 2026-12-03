"use client";

import { useMemo, useState } from "react";
import { isFullMatch } from "@/lib/relevance";
import { DEFAULT_DIR, sortProducts, type SortDir, type SortKey } from "@/lib/sort";
import type { Product, SearchResponse, StoreId } from "@/lib/types";

const STORE_STYLE: Record<StoreId, { label: string; badge: string }> = {
  continente: { label: "Continente", badge: "bg-red-600 text-white" },
  pingodoce: { label: "Pingo Doce", badge: "bg-green-700 text-white" },
  auchan: { label: "Auchan", badge: "bg-rose-500 text-white" },
  lidl: { label: "Lidl", badge: "bg-blue-700 text-yellow-300" },
};

const eur = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" });

export default function SearchApp() {
  const [query, setQuery] = useState("");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("relevance");
  const [dir, setDir] = useState<SortDir>(DEFAULT_DIR.relevance);
  const [showPartial, setShowPartial] = useState(false);
  const [hidden, setHidden] = useState<Set<StoreId>>(new Set());

  async function onSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (q.length < 2) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Erro na pesquisa");
      setData(body);
      setShowPartial(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro na pesquisa");
    } finally {
      setLoading(false);
    }
  }

  const partialCount = useMemo(
    () => (data ? data.results.flatMap((r) => r.products).filter((p) => !isFullMatch(p.relevance)).length : 0),
    [data],
  );

  const products = useMemo(() => {
    if (!data) return [];
    const all = data.results
      .flatMap((r) => r.products)
      .filter((p) => !hidden.has(p.store) && (showPartial || isFullMatch(p.relevance)));
    return sortProducts(all, sort, dir);
  }, [data, sort, dir, hidden, showPartial]);

  function toggleStore(id: StoreId) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Comparador de preços</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Pesquise um produto e compare preços no Continente, Pingo Doce, Auchan e Lidl.
        </p>
      </header>

      <form onSubmit={onSearch} className="flex gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ex.: leite meio gordo, azeite, arroz…"
          aria-label="Produto a pesquisar"
          className="flex-1 rounded-lg border border-neutral-300 bg-transparent px-4 py-3 outline-none focus:border-neutral-900 dark:border-neutral-700 dark:focus:border-neutral-200"
        />
        <button
          type="submit"
          disabled={loading || query.trim().length < 2}
          className="rounded-lg bg-neutral-900 px-6 py-3 font-medium text-white disabled:opacity-40 dark:bg-white dark:text-neutral-900"
        >
          {loading ? "A pesquisar…" : "Pesquisar"}
        </button>
      </form>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {data && (
        <section className="mt-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {data.results.map((r) => {
              const style = STORE_STYLE[r.store];
              const off = hidden.has(r.store);
              return (
                <button
                  key={r.store}
                  onClick={() => toggleStore(r.store)}
                  aria-pressed={!off}
                  title={r.error}
                  className={`rounded-full px-3 py-1 text-sm font-medium transition ${
                    off ? "bg-neutral-200 text-neutral-500 line-through dark:bg-neutral-800" : style.badge
                  }`}
                >
                  {style.label} · {r.error ? "indisponível" : r.products.filter((p) => isFullMatch(p.relevance)).length}
                </button>
              );
            })}
            <label className="ml-auto flex items-center gap-2 text-sm">
              Ordenar por
              <select
                value={sort}
                onChange={(e) => {
                  const key = e.target.value as SortKey;
                  setSort(key);
                  setDir(DEFAULT_DIR[key]);
                }}
                className="rounded-md border border-neutral-300 bg-transparent px-2 py-1 dark:border-neutral-700"
              >
                <option value="relevance">Relevância</option>
                <option value="price">Preço</option>
                <option value="unit">Preço por unidade (€/kg, €/L)</option>
                <option value="store">Supermercado</option>
              </select>
            </label>
            <button
              type="button"
              onClick={() => setDir((d) => (d === "asc" ? "desc" : "asc"))}
              aria-label={`Ordem ${dir === "asc" ? "crescente" : "decrescente"}. Clique para inverter.`}
              title="Inverter ordem"
              className="rounded-md border border-neutral-300 px-2 py-1 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
            >
              {dir === "asc" ? "↑ Crescente" : "↓ Decrescente"}
            </button>
          </div>

          {data.results
            .filter((r) => r.error)
            .map((r) => (
              <p key={r.store} className="mb-3 text-sm text-amber-700 dark:text-amber-400">
                {r.storeName} indisponível de momento: {r.error}
              </p>
            ))}

          {products.length === 0 ? (
            <p className="text-neutral-500">
              {partialCount > 0 && !showPartial
                ? `Nenhum produto contém todas as palavras de “${data.query}”.`
                : `Nenhum produto encontrado para “${data.query}”.`}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {products.map((p) => (
                <ProductCard key={`${p.store}-${p.id}`} p={p} />
              ))}
            </ul>
          )}

          {partialCount > 0 && (
            <button
              onClick={() => setShowPartial((v) => !v)}
              className="mt-6 text-sm text-neutral-500 underline underline-offset-4 hover:text-neutral-900 dark:hover:text-neutral-100"
            >
              {showPartial
                ? "Mostrar apenas resultados exatos"
                : `Mostrar ${partialCount} resultado${partialCount > 1 ? "s" : ""} parcia${partialCount > 1 ? "is" : "l"} (não contêm todas as palavras pesquisadas)`}
            </button>
          )}
        </section>
      )}
    </div>
  );
}

function ProductCard({ p }: { p: Product }) {
  const style = STORE_STYLE[p.store];
  const partial = !isFullMatch(p.relevance);
  return (
    <li
      className={`flex flex-col overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800 ${partial ? "opacity-60" : ""}`}
      title={partial ? "Resultado parcial" : undefined}
    >
      <a href={p.url} target="_blank" rel="noopener noreferrer" className="flex flex-1 flex-col p-3 hover:bg-neutral-50 dark:hover:bg-neutral-900">
        <div className="relative mb-3 flex aspect-square items-center justify-center rounded-lg bg-white">
          {p.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- remote store images, no optimization needed
            <img src={p.imageUrl} alt={p.name} loading="lazy" className="max-h-full max-w-full object-contain p-2" />
          ) : (
            <span className="text-xs text-neutral-400">sem imagem</span>
          )}
          <span className={`absolute left-1 top-1 rounded px-2 py-0.5 text-xs font-semibold ${style.badge}`}>
            {style.label}
          </span>
        </div>
        <p className="line-clamp-2 text-sm font-medium">{p.name}</p>
        {(p.brand || p.quantity) && (
          <p className="mt-0.5 text-xs text-neutral-500">{[p.brand, p.quantity].filter(Boolean).join(" · ")}</p>
        )}
        <div className="mt-auto pt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold">{eur.format(p.price)}</span>
            {p.listPrice && <span className="text-sm text-neutral-400 line-through">{eur.format(p.listPrice)}</span>}
          </div>
          {p.unitPrice && (
            <p className="text-xs text-neutral-500">
              {eur.format(p.unitPrice.value)}/{p.unitPrice.unit}
            </p>
          )}
          {p.availability && (
            <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">{p.availability}</p>
          )}
        </div>
      </a>
    </li>
  );
}
