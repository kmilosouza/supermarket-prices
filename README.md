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

## How it works

Continente, Pingo Doce and Auchan run on Salesforce Commerce Cloud, which exposes a `Search-UpdateGrid` endpoint returning product tiles as HTML. Lidl has a JSON search API.

```
src/lib/stores/sfcc.ts          shared fetcher for the Search-UpdateGrid endpoint
src/lib/stores/<store>.ts       parser per store -> Product[]
src/lib/stores/index.ts         store registry (add new supermarkets here)
src/lib/search.ts               parallel search, 10 s timeout per store, per-store in-memory cache (10 min)
src/lib/relevance.ts            filters out results that do not contain every searched word
src/lib/parse.ts                price / unit price / pack size parsing
src/app/api/search/route.ts     API route
src/components/SearchApp.tsx    search UI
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
- Check each store's terms of use before deploying publicly, and keep request volume low
  (the cache helps with that).

## Roadmap

1. **Crawl + database**: scheduled jobs store prices (e.g. Postgres) to enable price history and faster search.
2. **Product matching**: group the same product across stores (by EAN or name/size similarity).
3. **More stores**: Aldi (would need a headless browser to render its search page), Minipreço…
4. **Phase 2 – selling products**: auth, cart, checkout.
