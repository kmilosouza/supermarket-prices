import type { ParsedProduct, StoreId } from "../types";
import { searchAuchan } from "./auchan";
import { searchContinente } from "./continente";
import { searchLidl } from "./lidl";
import { searchPingoDoce } from "./pingodoce";

export interface StoreAdapter {
  id: StoreId;
  name: string;
  search: (query: string, signal?: AbortSignal) => Promise<ParsedProduct[]>;
  /** How long successful results are cached. Defaults to 10 minutes. */
  cacheTtlMs?: number;
}

/** To add a supermarket, write an adapter and register it here. */
export const STORES: StoreAdapter[] = [
  { id: "continente", name: "Continente", search: searchContinente },
  { id: "pingodoce", name: "Pingo Doce", search: searchPingoDoce },
  { id: "auchan", name: "Auchan", search: searchAuchan },
  // Leaflet offers change weekly, and Lidl's bot protection reacts to request volume.
  { id: "lidl", name: "Lidl", search: searchLidl, cacheTtlMs: 6 * 60 * 60 * 1000 },
];
