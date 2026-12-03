import * as cheerio from "cheerio";
import type { ParsedProduct } from "../types";
import { absoluteUrl, cleanText, parsePrice, parseUnitPrice } from "../parse";
import { fetchSearchGrid } from "./sfcc";

const BASE = "https://www.pingodoce.pt";
const GRID = `${BASE}/on/demandware.store/Sites-pingo-doce-Site/default/Search-UpdateGrid`;

export function parsePingoDoce(html: string): ParsedProduct[] {
  const $ = cheerio.load(html);
  const products: ParsedProduct[] = [];
  $("div.product[data-pid]").each((_, el) => {
    const tile = $(el);
    const id = tile.attr("data-pid")!;
    const link = tile.find(".product-name-link a").first();
    const name = cleanText(link.text());
    const url = absoluteUrl(link.attr("href"), BASE);
    const price = parsePrice(tile.find(".product-price .sales .value").first().attr("content"));
    if (!price || !url || !name) return;
    const listPrice = parsePrice(tile.find(".product-price .strike-through .value").first().attr("content"));
    // e.g. "1 L | 0,85 €/L"
    const unitText = cleanText(tile.find(".product-unit").first().text());
    const quantity = cleanText(unitText.split("|")[0]);
    products.push({
      store: "pingodoce",
      id,
      name,
      brand: cleanText(tile.find(".product-brand-name").first().text()) || undefined,
      price,
      listPrice: listPrice && listPrice > price ? listPrice : undefined,
      unitPrice: parseUnitPrice(unitText),
      quantity: quantity && !quantity.includes("€") ? quantity : undefined,
      imageUrl: absoluteUrl(tile.find("img.product-tile-component-image").attr("src"), BASE),
      url,
    });
  });
  return products;
}

export async function searchPingoDoce(q: string, signal?: AbortSignal) {
  return parsePingoDoce(await fetchSearchGrid(GRID, q, { signal }));
}
