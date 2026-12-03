export type StoreId = "continente" | "auchan" | "pingodoce" | "lidl";

export interface UnitPrice {
  value: number;
  /** Normalized unit: "kg", "L", "un", or the raw unit when unknown. */
  unit: string;
}

export interface Product {
  store: StoreId;
  id: string;
  name: string;
  brand?: string;
  /** Current selling price in EUR. */
  price: number;
  /** Original price when the product is on promotion. */
  listPrice?: number;
  unitPrice?: UnitPrice;
  /** Pack size as shown by the store, e.g. "1 L", "emb. 6 x 1 lt". */
  quantity?: string;
  imageUrl?: string;
  url: string;
  /** Limited availability, e.g. Lidl leaflet offers: "Disponível na loja 30.11. - 06.12.". */
  availability?: string;
  /** How well the product matches the search, 0..1 (+0.1 phrase bonus). >= 1 means all terms matched. */
  relevance: number;
}

export interface StoreResult {
  store: StoreId;
  storeName: string;
  products: Product[];
  error?: string;
}

export interface SearchResponse {
  query: string;
  results: StoreResult[];
}

/** What a store parser returns; relevance is added by the search service. */
export type ParsedProduct = Omit<Product, "relevance">;
