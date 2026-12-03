import type { ParsedProduct, StoreId } from "../types";
import { searchAuchan } from "./auchan";
import { searchContinente } from "./continente";
import { searchPingoDoce } from "./pingodoce";

export interface StoreAdapter {
  id: StoreId;
  name: string;
  search: (query: string, signal?: AbortSignal) => Promise<ParsedProduct[]>;
}

/** To add a supermarket, write an adapter and register it here. */
export const STORES: StoreAdapter[] = [
  { id: "continente", name: "Continente", search: searchContinente },
  { id: "pingodoce", name: "Pingo Doce", search: searchPingoDoce },
  { id: "auchan", name: "Auchan", search: searchAuchan },
];
