# Supermarket price comparison (Portugal)

Search a product and compare prices across **Continente**, **Pingo Doce** and **Auchan** in real time.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # parser tests against saved store responses
```

API: `GET /api/search?q=leite` returns `{ query, results: [{ store, storeName, products, error? }] }`.

## How it works

All three stores run on Salesforce Commerce Cloud, which exposes a `Search-UpdateGrid` endpoint returning product tiles as HTML.

```
src/lib/stores/sfcc.ts          shared fetcher for the Search-UpdateGrid endpoint
src/lib/stores/<store>.ts       HTML parser per store -> Product[]
src/lib/stores/index.ts         store registry (add new supermarkets here)
src/lib/search.ts               parallel search, 10 s timeout per store, 10 min in-memory cache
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
- Check each store's terms of use before deploying publicly, and keep request volume low
  (the cache helps with that).

## Roadmap

1. **Crawl + database**: scheduled jobs store prices (e.g. Postgres) to enable price history and faster search.
2. **Product matching**: group the same product across stores (by EAN or name/size similarity).
3. **More stores**: Intermarché, Lidl, Minipreço…
4. **Phase 2 – selling products**: auth, cart, checkout.
