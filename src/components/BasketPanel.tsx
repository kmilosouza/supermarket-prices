"use client";

import { useCallback, useState } from "react";
import type { BasketResult } from "@/lib/basket";
import { Alert, ComparisonSkeleton, ComparisonView, SidePanel } from "./Comparison";
import { BasketIcon } from "./icons";
export interface BasketState {
  data: BasketResult | null;
  error: string | null;
  loading: boolean;
  /** Fetches the basket unless it is already loaded or loading. Call it when opening the panel. */
  load: () => void;
}

export function useBasket(): BasketState {
  const [data, setData] = useState<BasketResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    if (data || loading) return;
    setLoading(true);
    setError(null);
    fetch("/api/basket")
      .then(async (res) => {
        if (!res.ok) throw new Error("Não foi possível montar o cabaz agora.");
        setData(await res.json());
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Erro ao montar o cabaz."))
      .finally(() => setLoading(false));
  }, [data, loading]);

  return { data, error, loading, load };
}

/** Side panel with the cabaz básico: combined cheapest basket vs each store, savings and item details. */
export function BasketPanel({ open, onClose, basket }: { open: boolean; onClose: () => void; basket: BasketState }) {
  const { data, error, loading } = basket;
  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title="Cabaz Básico"
      subtitle="Quanto custa em cada supermercado, e combinando"
      icon={<BasketIcon className="h-5 w-5" />}
    >
      {loading && <ComparisonSkeleton rows={8} />}
      {error && <Alert tone="error">{error}</Alert>}
      {data && <ComparisonView data={data} />}
    </SidePanel>
  );
}
