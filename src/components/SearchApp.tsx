"use client";

import { useMemo, useState } from "react";
import { findDeals } from "@/lib/deals";
import { isFullMatch } from "@/lib/relevance";
import { DEFAULT_DIR, sortProducts, type SortDir, type SortKey } from "@/lib/sort";
import type { Product, SearchResponse, StoreId } from "@/lib/types";
import { BasketPanel, useBasket } from "./BasketPanel";
import { ListPanel } from "./ListPanel";
import { entryKey, useShoppingList } from "./shopping-list";
import { AlertIcon, ArrowDownIcon, ArrowUpIcon, BasketIcon, CheckIcon, ListIcon, ScaleIcon, SearchIcon, TagIcon } from "./icons";
import { ProductCard, ProductCardSkeleton, type Highlight } from "./ProductCard";
import { SearchForm } from "./SearchForm";
import { APP_NAME, eur, STORE_ORDER, STORE_STYLE } from "./stores";

const SUGGESTIONS = ["leite meio gordo", "azeite", "arroz agulha", "café", "atum", "bacalhau", "iogurte grego", "ovos"];

const SORT_LABEL: Record<SortKey, string> = {
  relevance: "Relevância",
  price: "Preço",
  unit: "Preço por kg / L",
  store: "Supermercado",
};

export default function SearchApp() {
  const [query, setQuery] = useState("");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("relevance");
  const [dir, setDir] = useState<SortDir>(DEFAULT_DIR.relevance);
  const [showPartial, setShowPartial] = useState(false);
  const [hidden, setHidden] = useState<Set<StoreId>>(new Set());
  const [basketOpen, setBasketOpen] = useState(false);
  const basket = useBasket();
  const [listOpen, setListOpen] = useState(false);
  const list = useShoppingList();

  function openBasket() {
    basket.load();
    setBasketOpen(true);
  }

  async function runSearch(raw: string) {
    const q = raw.trim();
    if (q.length < 2) return;
    setQuery(q);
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

  const allProducts = useMemo(() => data?.results.flatMap((r) => r.products) ?? [], [data]);
  const partialCount = useMemo(() => allProducts.filter((p) => !isFullMatch(p.relevance)).length, [allProducts]);

  const products = useMemo(() => {
    const visible = allProducts.filter((p) => !hidden.has(p.store) && (showPartial || isFullMatch(p.relevance)));
    return sortProducts(visible, sort, dir);
  }, [allProducts, sort, dir, hidden, showPartial]);

  // Deals are computed on exact matches only, so a partial result never wins "cheapest".
  const deals = useMemo(() => findDeals(products.filter((p) => isFullMatch(p.relevance))), [products]);

  function highlightsFor(p: Product): Highlight[] {
    const h: Highlight[] = [];
    if (deals.cheapest === p) h.push("cheapest");
    if (deals.bestUnit === p) h.push("bestUnit");
    return h;
  }

  function toggleStore(id: StoreId) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function reset() {
    setData(null);
    setQuery("");
    setError(null);
    setHidden(new Set());
  }

  const showHero = !data && !loading;
  /** The query of the results on screen (what "+" adds to the list). */
  const searched = data?.query ?? "";

  return (
    <div className="flex min-h-full flex-1 flex-col bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-white/80 backdrop-blur-md dark:border-stone-800 dark:bg-stone-950/80">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-4 px-4 sm:px-6">
          <button onClick={reset} className="flex shrink-0 items-center gap-2" aria-label={`${APP_NAME}: voltar ao início`}>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <BasketIcon className="h-5 w-5" />
            </span>
            <span className="hidden text-lg font-bold tracking-tight sm:inline">{APP_NAME}</span>
          </button>
          {!showHero && (
            <div className="max-w-xl flex-1">
              <SearchForm value={query} onChange={setQuery} onSubmit={() => runSearch(query)} loading={loading} />
            </div>
          )}
          <button
            onClick={openBasket}
            className="ml-auto flex shrink-0 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:border-emerald-300 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900"
          >
            <BasketIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Cabaz Básico</span>
            <span className="sm:hidden">Cabaz</span>
          </button>
          <button
            onClick={() => setListOpen(true)}
            aria-label={`A minha lista (${list.items.length} produtos)`}
            className="flex shrink-0 items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <ListIcon className="h-4 w-4" />
            <span className="hidden sm:inline">A minha lista</span>
            {list.items.length > 0 && (
              <span className="rounded-full bg-white/25 px-1.5 text-xs font-bold tabular-nums">{list.items.length}</span>
            )}
          </button>
        </div>
      </header>

      <BasketPanel open={basketOpen} onClose={() => setBasketOpen(false)} basket={basket} />
      <ListPanel open={listOpen} onClose={() => setListOpen(false)} list={list} />

      <main className="flex-1">
        {showHero ? (
          <Hero query={query} setQuery={setQuery} onSearch={runSearch} loading={loading} error={error} onOpenBasket={openBasket} onOpenList={() => setListOpen(true)} />
        ) : (
          <div className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6">
            {/* Title + best deals */}
            <section className="pt-8">
              {loading && !data ? (
                <div className="h-8 w-64 animate-pulse rounded-lg bg-stone-200 dark:bg-stone-800" />
              ) : data ? (
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  {products.length} {products.length === 1 ? "produto" : "produtos"}{" "}
                  <span className="font-normal text-stone-500">para</span> “{data.query}”
                </h1>
              ) : null}

              {error && <ErrorBox>{error}</ErrorBox>}

              {(deals.cheapest || deals.bestUnit) && (
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {deals.cheapest && (
                    <DealCard
                      icon={<TagIcon className="h-5 w-5" />}
                      label="Preço mais baixo"
                      value={eur.format(deals.cheapest.price)}
                      product={deals.cheapest}
                    />
                  )}
                  {deals.bestUnit?.unitPrice && (
                    <DealCard
                      icon={<ScaleIcon className="h-5 w-5" />}
                      label={`Melhor preço por ${deals.bestUnit.unitPrice.unit}`}
                      value={`${eur.format(deals.bestUnit.unitPrice.value)}/${deals.bestUnit.unitPrice.unit}`}
                      product={deals.bestUnit}
                    />
                  )}
                </div>
              )}
            </section>

            {/* Filters + sort */}
            {data && (
              <div className="sticky top-16 z-10 -mx-4 mt-6 border-b border-stone-200 bg-stone-50/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 dark:border-stone-800 dark:bg-stone-950/90">
                <div className="flex flex-wrap items-center gap-2">
                  {STORE_ORDER.map((id) => data.results.find((r) => r.store === id))
                    .filter((r) => r !== undefined)
                    .map((r) => {
                      const style = STORE_STYLE[r.store];
                      const off = hidden.has(r.store);
                      const count = r.products.filter((p) => isFullMatch(p.relevance)).length;
                      return (
                        <button
                          key={r.store}
                          onClick={() => toggleStore(r.store)}
                          aria-pressed={!off}
                          title={r.error ?? (off ? `Mostrar ${style.label}` : `Esconder ${style.label}`)}
                          className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                            off
                              ? "border-stone-200 bg-transparent text-stone-400 dark:border-stone-800"
                              : "border-stone-200 bg-white text-stone-800 shadow-sm hover:border-stone-300 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                          }`}
                        >
                          <span className={`h-2.5 w-2.5 rounded-full ${off ? "bg-stone-300 dark:bg-stone-700" : style.dot}`} />
                          <span className={off ? "line-through" : ""}>{style.label}</span>
                          {r.error ? (
                            <AlertIcon className="h-4 w-4 text-amber-500" />
                          ) : (
                            <span
                              className={`rounded-full px-1.5 text-xs tabular-nums ${
                                off ? "bg-stone-100 dark:bg-stone-900" : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                              }`}
                            >
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}

                  <div className="ml-auto flex items-center gap-1.5">
                    <label htmlFor="sort" className="hidden text-sm text-stone-500 sm:inline">
                      Ordenar por
                    </label>
                    <select
                      id="sort"
                      value={sort}
                      onChange={(e) => {
                        const key = e.target.value as SortKey;
                        setSort(key);
                        setDir(DEFAULT_DIR[key]);
                      }}
                      className="rounded-full border border-stone-200 bg-white py-1.5 pl-3 pr-8 text-sm font-medium shadow-sm outline-none focus:border-emerald-500 dark:border-stone-700 dark:bg-stone-900"
                    >
                      {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
                        <option key={k} value={k}>
                          {SORT_LABEL[k]}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setDir((d) => (d === "asc" ? "desc" : "asc"))}
                      aria-label={`Ordem ${dir === "asc" ? "crescente" : "decrescente"}. Clique para inverter.`}
                      title={dir === "asc" ? "Crescente" : "Decrescente"}
                      className="flex items-center gap-1 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-sm font-medium shadow-sm transition hover:border-stone-300 dark:border-stone-700 dark:bg-stone-900"
                    >
                      {dir === "asc" ? <ArrowUpIcon className="h-4 w-4" /> : <ArrowDownIcon className="h-4 w-4" />}
                      <span className="hidden sm:inline">{dir === "asc" ? "Crescente" : "Decrescente"}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Unavailable stores */}
            {data?.results
              .filter((r) => r.error)
              .map((r) => (
                <ErrorBox key={r.store} tone="warning">
                  <strong className="font-semibold">{r.storeName} indisponível de momento:</strong> {r.error}
                </ErrorBox>
              ))}

            {/* Results */}
            <section className="mt-6" aria-live="polite" aria-busy={loading}>
              {loading ? (
                <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {Array.from({ length: 10 }, (_, i) => (
                    <ProductCardSkeleton key={i} />
                  ))}
                </ul>
              ) : data && products.length === 0 ? (
                <EmptyState
                  query={data.query}
                  partialOnly={partialCount > 0 && !showPartial}
                  onSuggestion={runSearch}
                />
              ) : (
                <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {products.map((p) => (
                    <ProductCard
                      key={`${p.store}-${p.id}`}
                      p={p}
                      highlights={highlightsFor(p)}
                      inList={list.has(entryKey(searched, p))}
                      onAdd={list.full && !list.has(entryKey(searched, p)) ? undefined : () => list.add(searched, p)}
                    />
                  ))}
                </ul>
              )}

              {!loading && partialCount > 0 && (
                <div className="mt-8 flex justify-center">
                  <button
                    onClick={() => setShowPartial((v) => !v)}
                    className="rounded-full border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-600 shadow-sm transition hover:border-stone-300 hover:text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:text-white"
                  >
                    {showPartial
                      ? "Mostrar apenas resultados exatos"
                      : `Mostrar ${partialCount} resultado${partialCount > 1 ? "s" : ""} parcia${partialCount > 1 ? "is" : "l"}`}
                  </button>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-stone-200 py-6 text-center text-xs text-stone-500 dark:border-stone-800">
        Preços obtidos dos sites de cada supermercado e podem variar em loja. Os preços do Lidl referem-se a
        promoções do folheto.
      </footer>
    </div>
  );
}

function Hero({
  query,
  setQuery,
  onSearch,
  loading,
  error,
  onOpenBasket,
  onOpenList,
}: {
  query: string;
  setQuery: (q: string) => void;
  onSearch: (q: string) => void;
  loading: boolean;
  error: string | null;
  onOpenBasket: () => void;
  onOpenList: () => void;
}) {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,var(--tw-gradient-stops))] from-emerald-100 via-stone-50 to-stone-50 dark:from-emerald-950/60 dark:via-stone-950 dark:to-stone-950" />
      <div className="relative mx-auto flex max-w-3xl flex-col items-center px-4 pb-24 pt-20 text-center sm:pt-28">
        <span className="mb-5 rounded-full border border-emerald-200 bg-white/70 px-3 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-900 dark:bg-stone-900/70 dark:text-emerald-300">
          4 supermercados · preços em tempo real
        </span>
        <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">
          Compare preços de supermercado <span className="text-emerald-600">num só lugar</span>
        </h1>
        <p className="mt-4 max-w-xl text-base text-stone-600 text-balance sm:text-lg dark:text-stone-400">
          Pesquise um produto e veja lado a lado os preços, promoções e o preço por kg ou litro.
        </p>

        <div className="mt-8 w-full">
          <SearchForm value={query} onChange={setQuery} onSubmit={() => onSearch(query)} loading={loading} size="lg" autoFocus />
        </div>

        {error && <ErrorBox>{error}</ErrorBox>}

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => onSearch(s)}
              className="rounded-full border border-stone-200 bg-white/80 px-3 py-1.5 text-sm text-stone-700 shadow-sm transition hover:border-emerald-300 hover:text-emerald-700 dark:border-stone-700 dark:bg-stone-900/80 dark:text-stone-300 dark:hover:border-emerald-700 dark:hover:text-emerald-300"
            >
              {s}
            </button>
          ))}
        </div>

        <div className="mt-10 grid w-full gap-3 md:grid-cols-2">
        <button
          onClick={onOpenBasket}
          className="group flex w-full items-center gap-4 rounded-2xl border border-emerald-200 bg-white/90 p-4 text-left shadow-sm transition hover:border-emerald-400 hover:shadow-md dark:border-emerald-900 dark:bg-stone-900/90 dark:hover:border-emerald-700"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <BasketIcon className="h-6 w-6" />
          </span>
          <span className="flex-1">
            <span className="block font-semibold">Cabaz Básico</span>
            <span className="block text-sm text-stone-500 dark:text-stone-400">
              12 produtos essenciais: quanto custam em cada supermercado e quanto poupa a combinar
            </span>
          </span>
          <span className="text-emerald-600 transition group-hover:translate-x-1" aria-hidden="true">
            →
          </span>
        </button>
        <button
          onClick={onOpenList}
          className="group flex w-full items-center gap-4 rounded-2xl border border-emerald-200 bg-white/90 p-4 text-left shadow-sm transition hover:border-emerald-400 hover:shadow-md dark:border-emerald-900 dark:bg-stone-900/90 dark:hover:border-emerald-700"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-white dark:bg-stone-700">
            <CheckIcon className="h-6 w-6" />
          </span>
          <span className="flex-1">
            <span className="block font-semibold">A minha lista</span>
            <span className="block text-sm text-stone-500 dark:text-stone-400">
              Escolha os seus produtos e veja quanto custam em cada supermercado e a combinar
            </span>
          </span>
          <span className="text-emerald-600 transition group-hover:translate-x-1" aria-hidden="true">
            →
          </span>
        </button>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm text-stone-500">
          <span>Pesquisamos em</span>
          {STORE_ORDER.map((id) => (
            <span key={id} className="flex items-center gap-2 font-medium text-stone-700 dark:text-stone-300">
              <span className={`h-2.5 w-2.5 rounded-full ${STORE_STYLE[id].dot}`} />
              {STORE_STYLE[id].label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function DealCard({ icon, label, value, product }: { icon: React.ReactNode; label: string; value: string; product: Product }) {
  const store = STORE_STYLE[product.store];
  return (
    <a
      href={product.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-4 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4 shadow-sm transition hover:shadow-md dark:border-emerald-900 dark:from-emerald-950/50 dark:to-stone-900"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium uppercase tracking-wide text-emerald-700 dark:text-emerald-400">{label}</p>
        <p className="truncate text-sm text-stone-700 dark:text-stone-300">
          {product.name} <span className="text-stone-400">·</span> {store.label}
        </p>
      </div>
      <span className="shrink-0 text-xl font-bold tracking-tight">{value}</span>
    </a>
  );
}

function ErrorBox({ children, tone = "error" }: { children: React.ReactNode; tone?: "error" | "warning" }) {
  const styles =
    tone === "error"
      ? "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
      : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300";
  return (
    <p className={`mt-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-left text-sm ${styles}`}>
      <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function EmptyState({
  query,
  partialOnly,
  onSuggestion,
}: {
  query: string;
  partialOnly: boolean;
  onSuggestion: (q: string) => void;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-stone-300 px-6 py-16 text-center dark:border-stone-700">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-400 dark:bg-stone-800">
        <SearchIcon className="h-6 w-6" />
      </span>
      <p className="mt-4 font-semibold">
        {partialOnly ? `Nenhum produto contém todas as palavras de “${query}”` : `Nenhum produto encontrado para “${query}”`}
      </p>
      <p className="mt-1 text-sm text-stone-500">
        {partialOnly ? "Veja os resultados parciais abaixo, ou tente uma pesquisa mais simples." : "Experimente outra pesquisa:"}
      </p>
      {!partialOnly && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {SUGGESTIONS.slice(0, 4).map((s) => (
            <button
              key={s}
              onClick={() => onSuggestion(s)}
              className="rounded-full border border-stone-200 bg-white px-3 py-1.5 text-sm transition hover:border-emerald-300 hover:text-emerald-700 dark:border-stone-700 dark:bg-stone-900"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
