import type { StoreId } from "@/lib/types";

export const APP_NAME = "Cabaz";

/** Store display names and brand-ish colours (dot = filter chip, badge = card label). */
export const STORE_STYLE: Record<StoreId, { label: string; dot: string; badge: string }> = {
  continente: { label: "Continente", dot: "bg-red-600", badge: "bg-red-600 text-white" },
  pingodoce: { label: "Pingo Doce", dot: "bg-green-700", badge: "bg-green-700 text-white" },
  auchan: { label: "Auchan", dot: "bg-rose-500", badge: "bg-rose-500 text-white" },
  lidl: { label: "Lidl", dot: "bg-blue-700 ring-2 ring-yellow-300", badge: "bg-blue-700 text-yellow-300" },
};

export const STORE_ORDER: StoreId[] = ["continente", "pingodoce", "auchan", "lidl"];

export const eur = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" });
