import * as cheerio from "cheerio";
import type { ParsedProduct } from "../types";
import { absoluteUrl, cleanText, parsePrice, parseUnitPrice } from "../parse";
import { fetchSearchGrid } from "./sfcc";

const BASE = "https://www.continente.pt";
const GRID = `${BASE}/on/demandware.store/Sites-continente-Site/default/Search-UpdateGrid`;

export function parseContinente(html: string): ParsedProduct[] {
  const $ = cheerio.load(html);
  const products: ParsedProduct[] = [];
  $("div.product[data-pid]").each((_, el) => {
    const tile = $(el);
    const id = tile.attr("data-pid")!;
    let info: { name?: string; brand?: string; price?: number } = {};
    try {
      info = JSON.parse(tile.find("[data-product-tile-impression]").attr("data-product-tile-impression") ?? "{}");
    } catch {
      /* fall back to DOM */
    }
    const price = parsePrice(cleanText(tile.find(".pwc-tile--price-primary").first().text())) ?? info.price;
    const href = tile.find("a[href*='/produto/']").first().attr("href");
    const url = absoluteUrl(href, BASE);
    const name = cleanText(info.name) || cleanText(tile.find(".pwc-tile--description").text());
    if (!price || !url || !name) return;
    const listPrice = parsePrice(cleanText(tile.find(".prices-wrapper .list").text()));
    products.push({
      store: "continente",
      id,
      name,
      brand: cleanText(info.brand) || undefined,
      price,
      listPrice: listPrice && listPrice > price ? listPrice : undefined,
      unitPrice: parseUnitPrice(tile.find(".pwc-tile--price-secondary").text()),
      quantity: cleanText(tile.find(".pwc-tile--quantity").first().text()) || undefined,
      imageUrl: absoluteUrl(tile.find("img.ct-tile-image").attr("data-src"), BASE),
      url,
    });
  });
  return products;
}

export async function searchContinente(q: string, signal?: AbortSignal) {
  return parseContinente(await fetchSearchGrid(GRID, q, { signal }));
}
