import * as cheerio from "cheerio";
import type { ParsedProduct } from "../types";
import { absoluteUrl, cleanText, parsePrice, parseUnitPrice, titleCaseIfLower } from "../parse";
import { fetchSearchGrid } from "./sfcc";

const BASE = "https://www.auchan.pt";
const GRID = `${BASE}/on/demandware.store/Sites-AuchanPT-Site/pt_PT/Search-UpdateGrid`;

export function parseAuchan(html: string): ParsedProduct[] {
  const $ = cheerio.load(html);
  const products: ParsedProduct[] = [];
  $("div.product[data-pid]").each((_, el) => {
    const tile = $(el);
    const id = tile.attr("data-pid")!;
    const link = tile.find(".auc-product-tile__name a").first();
    const name = titleCaseIfLower(cleanText(link.text()));
    const url = absoluteUrl(link.attr("href"), BASE);
    const price = parsePrice(tile.find(".price .sales .value").first().attr("content"));
    if (!price || !url || !name) return;
    const listPrice = parsePrice(tile.find(".price .strike-through .value, .price .list .value").first().attr("content"));
    const img = tile.find("img.tile-image").first();
    products.push({
      store: "auchan",
      id,
      name,
      price,
      listPrice: listPrice && listPrice > price ? listPrice : undefined,
      unitPrice: parseUnitPrice(tile.find(".auc-measures--price-per-unit").text()),
      imageUrl: absoluteUrl(img.attr("data-src") || img.attr("src"), BASE),
      url,
    });
  });
  return products;
}

export async function searchAuchan(q: string, signal?: AbortSignal) {
  return parseAuchan(await fetchSearchGrid(GRID, q, { signal }));
}
