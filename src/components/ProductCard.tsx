import { discountPercent } from "@/lib/deals";
import { isFullMatch } from "@/lib/relevance";
import type { Product } from "@/lib/types";
import { CalendarIcon, ExternalIcon } from "./icons";
import { AddButton } from "./ListPanel";
import { eur, STORE_STYLE } from "./stores";
import { StoreLogo } from "./StoreLogo";

export type Highlight = "cheapest" | "bestUnit";

const HIGHLIGHT_LABEL: Record<Highlight, string> = {
  cheapest: "Mais barato",
  bestUnit: "Melhor €/kg·L",
};

export function ProductCard({
  p,
  highlights = [],
  inList = false,
  onAdd,
}: {
  p: Product;
  highlights?: Highlight[];
  /** Whether this product is already in "A minha lista". */
  inList?: boolean;
  /** Adds it to the list; omitted when the list is full. */
  onAdd?: () => void;
}) {
  const store = STORE_STYLE[p.store];
  const partial = !isFullMatch(p.relevance);
  const discount = discountPercent(p);
  const highlighted = highlights.length > 0;

  return (
    <li
      className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg dark:bg-stone-900 ${
        highlighted
          ? "border-emerald-500 ring-1 ring-emerald-500/40"
          : "border-stone-200 dark:border-stone-800"
      } ${partial ? "opacity-60 hover:opacity-100" : ""}`}
    >
      <a
        href={p.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex flex-1 flex-col focus-visible:outline-none"
        aria-label={`${p.name}, ${eur.format(p.price)} no ${store.label}. Abrir na loja.`}
      >
        <div className="relative flex aspect-[4/3] items-center justify-center bg-white p-4">
          {p.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- remote store images, no optimization needed
            <img
              src={p.imageUrl}
              alt=""
              loading="lazy"
              className="max-h-full max-w-full object-contain transition duration-300 group-hover:scale-105"
            />
          ) : (
            <span className="text-xs text-stone-400">sem imagem</span>
          )}
          <span
            className={`absolute left-3 top-3 flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2.5 text-[11px] font-semibold shadow-sm ${store.badge}`}
          >
            <StoreLogo store={p.store} size="xs" className="rounded-full" />
            {store.label}
          </span>
          {discount && (
            <span className="absolute right-3 top-3 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-amber-950 shadow-sm">
              -{discount}%
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-1 border-t border-stone-100 p-4 dark:border-stone-800">
          {highlighted && (
            <div className="mb-1 flex flex-wrap gap-1">
              {highlights.map((h) => (
                <span
                  key={h}
                  className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                >
                  {HIGHLIGHT_LABEL[h]}
                </span>
              ))}
            </div>
          )}
          <p className="line-clamp-2 text-sm font-medium leading-snug text-stone-900 dark:text-stone-100">{p.name}</p>
          {(p.brand || p.quantity) && (
            <p className="truncate text-xs text-stone-500 dark:text-stone-400">
              {[p.brand, p.quantity].filter(Boolean).join(" · ")}
            </p>
          )}

          <div className="mt-auto pt-3">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-xl font-bold tracking-tight text-stone-900 dark:text-white">{eur.format(p.price)}</span>
              {p.listPrice && <span className="text-sm text-stone-400 line-through">{eur.format(p.listPrice)}</span>}
            </div>
            {p.unitPrice && (
              <span className="mt-1 inline-block rounded-md bg-stone-100 px-1.5 py-0.5 text-xs font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                {eur.format(p.unitPrice.value)}/{p.unitPrice.unit}
              </span>
            )}
            {p.availability && (
              <p className="mt-2 flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
                {p.availability}
              </p>
            )}
            {partial && <p className="mt-2 text-[11px] text-stone-400">Resultado parcial</p>}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-stone-100 px-4 py-2.5 text-xs font-medium text-stone-500 transition group-hover:text-emerald-700 dark:border-stone-800 dark:text-stone-400 dark:group-hover:text-emerald-400">
          Ver na loja
          <ExternalIcon className="h-3.5 w-3.5" />
        </div>
      </a>
      {/* Outside the link: a button can't be nested in <a>. */}
      <div className="flex justify-end border-t border-stone-100 px-3 py-2 dark:border-stone-800">
        <AddButton inList={inList} disabled={!onAdd} onClick={() => onAdd?.()} />
      </div>
    </li>
  );
}

export function ProductCardSkeleton() {
  return (
    <li className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900" aria-hidden="true">
      <div className="aspect-[4/3] animate-pulse bg-stone-100 dark:bg-stone-800" />
      <div className="space-y-2 p-4">
        <div className="h-3 w-4/5 animate-pulse rounded bg-stone-100 dark:bg-stone-800" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-stone-100 dark:bg-stone-800" />
        <div className="h-5 w-1/3 animate-pulse rounded bg-stone-100 pt-4 dark:bg-stone-800" />
      </div>
    </li>
  );
}
