# Supermarket price comparison (Portugal)

Search a product and compare prices across **Continente**, **Pingo Doce**, **Auchan** and **Lidl** in real time.

| Store | Source | Coverage |
|---|---|---|
| Continente, Pingo Doce, Auchan | Online shop search (Salesforce Commerce Cloud `Search-UpdateGrid`, HTML) | Full online catalog |
| Lidl | `lidl.pt/q/api/search` (JSON): full offer list downloaded every 6 h, searched locally | **Leaflet offers only** (~250 products), with in-store date range; Lidl PT has no online grocery shop |
| Mercadona | — | Not possible: no online shop in Portugal ([official FAQ](https://www.mercadona.pt/pt/apoio-cliente/perguntas-frequentes/tem-um-servico-de-compra-online-/faq)) |
| Aldi | — | Not yet: search results are loaded client-side only (see roadmap) |

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # parser tests against saved store responses
```

API: `GET /api/search?q=leite` returns `{ query, results: [{ store, storeName, products, error? }] }`.
`GET /api/basket` returns the **Cabaz Básico** comparison: `{ lines, total, found, stores, bestSingleStore?, savingVsBestSingle?, unavailableStores, generatedAt }`.
`POST /api/list` with `{ items: [{ query, size?: { amount, unit: "kg" | "L" }, qty }] }` (up to 30) prices the
user's list and returns the same comparison.

## Cabaz Básico

The "Cabaz Básico" button prices 12 staples (leite UHT meio-gordo 1 L, arroz agulha 1 kg, esparguete
500 g, azeite virgem extra 75 cl, óleo 1 L, açúcar branco 1 kg, farinha de trigo 1 kg, atum em óleo,
café moído 250 g, manteiga 250 g, bolacha Maria 200 g, sal grosso 1 kg) in every store, and compares
buying it all in one supermarket with combining them (each item where it is cheapest).

- Each item (`src/lib/basket.ts`) has required words, excluded variants (integral, bio, descafeinado…)
  and an accepted pack size, read from the store's quantity field ("emb. 1 kg", "1 L"), else the name
  or URL. Multipacks ("emb. 6 x 1 lt") count as the whole pack, so they are not compared with 1 L.
- Tuna accepts ~110–120 g cans or 72–85 g drained weight, because Pingo Doce lists the drained weight.
- **Fair comparison**: each store is compared with the combined price of the *same items* it has
  (`extra`), so a store missing items does not look cheaper. The cheapest store with every item is
  the "best single store"; `savingVsBestSingle` is how much combining saves compared with it.
- Lidl is left out: online it only has its weekly leaflet offers, not a catalogue.
- The result is cached for 30 minutes (not when a store failed), and concurrent requests share one build.

## A minha lista

The user builds their own list and compares it like the Cabaz Básico:

- **Produtos principais**: 20 common products the user ticks (leite, arroz, esparguete, azeite, café,
  iogurte, queijo flamengo, fiambre, detergente da loiça, …; `src/lib/catalog.ts`). Each has tuned matching
  rules and a fixed pack size, like the Cabaz Básico items.
- **Outros produtos**: anything else is found with the search in the panel, or the **Adicionar** button on any
  search result. Search results that a main product already covers are not repeated; the panel offers to tick it.
- **Pesquisar preços** prices the list. The list (with quantities) is kept in the browser's `localStorage`.
- Each searched entry is **the searched words + the pack size of the picked product** ("Azeite gallo · 750 ml").
  Every store is searched for those words (in the product name or brand) and its cheapest product in that
  size is used, so stores are compared on the same product. Products without a size match any size.
  More specific words give closer matches (e.g. "azeite gallo virgem extra").
- Products that no store sells are listed as "não encontrado" and don't stop a store from counting as
  complete for the "best single store".
- Totals multiply each price by its quantity; the savings and best single store work as in the Cabaz Básico.
  Lidl is left out here too (leaflet offers only).

## How it works

Continente, Pingo Doce and Auchan run on Salesforce Commerce Cloud, which exposes a `Search-UpdateGrid` endpoint returning product tiles as HTML. Lidl has a JSON search API.

```
src/lib/stores/sfcc.ts          shared fetcher for the Search-UpdateGrid endpoint
src/lib/stores/<store>.ts       parser per store -> Product[]
src/lib/stores/index.ts         store registry (add new supermarkets here)
src/lib/search.ts               parallel search, 10 s timeout per store, per-store in-memory cache (10 min)
src/lib/relevance.ts            filters out results that do not contain every searched word
src/lib/parse.ts                price / unit price / pack size parsing
src/lib/basket.ts               cabaz básico items, matching and the per-store comparison
src/lib/basket-search.ts        searches items in every store (priceItems); caches the cabaz básico
src/lib/list.ts                 "A minha lista" request validation, labels and keys
src/lib/catalog.ts              "Produtos principais" (main products the user can tick)
src/app/api/search/route.ts     API route
src/app/api/basket/route.ts     basket API route
src/app/api/list/route.ts       list API route
src/components/SearchApp.tsx    search UI
src/components/BasketPanel.tsx  cabaz básico panel
src/components/ListPanel.tsx    "A minha lista" panel; Comparison.tsx is shared by both panels
test/fixtures/                  real store responses used by the tests
```

If a store fails or times out, the others still return results, and that store shows "erro" in the UI.
When a store doesn't show a unit price, it is derived from the pack size or product name (e.g. "750 Ml").

## Notes

- Store markup can change without notice. When a store stops returning products, save a fresh
  response into `test/fixtures/`, then update that store's parser and tests.
- Lidl's CDN bot protection answers 401 (or drops the connection) after many requests in a short time,
  regardless of whether the product exists. Lidl never returns "not found": an unknown product
  simply yields 0 matches. To stay under the limit, the app downloads Lidl's whole offer list
  (empty query, 60 per page, ~5 requests) at most every 6 hours and searches it locally. If a
  refresh is blocked, the previous copy is served (up to 48 h); with no copy, Lidl is not
  contacted again for 5 minutes and the UI shows "Lidl indisponível de momento".
  If a download is blocked part-way, the pages already received are kept and the rest is
  retried after the cooldown.
- In testing, Lidl's protection tolerated `curl` but blocked Node's `fetch` after about one request
  for several minutes, so in practice the Lidl list is often only partially downloaded.
- Store icons in `public/stores/` are each store's own favicon, downloaded from its website
  (`src/components/StoreLogo.tsx`). They are the stores' trademarks, used only to identify them.
- Check each store's terms of use before deploying publicly, and keep request volume low
  (the cache helps with that).

## Roadmap

1. **Crawl + database**: scheduled jobs store prices (e.g. Postgres) to enable price history and faster search.
2. **Product matching**: group the same product across stores (by EAN or name/size similarity).
3. **More stores**: Aldi (would need a headless browser to render its search page), Minipreço…
4. **Phase 2 – selling products**: auth, cart, checkout.
