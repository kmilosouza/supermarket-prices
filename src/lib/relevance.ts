// Stores' own search engines are inconsistent: some match ANY word of the query
// (e.g. Pingo Doce returns every "leite" for "leite nido"). We re-check every
// product against the query so results are comparable across stores.

/** Words too generic to require a match. "sem" is kept on purpose ("sem lactose"). */
const STOPWORDS = new Set(["de", "da", "do", "das", "dos", "e", "com", "para", "a", "o", "em"]);

/** Lowercase, strip accents, split "1l"/"500g" style tokens consistently. */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    // Abbreviations common in store product names: "S/lactose", "M/gordo", "C/gas", "0% Lactose".
    .replace(/\bs\//g, "sem ")
    .replace(/\bc\//g, "com ")
    .replace(/\bm\/(?=\s*gord)/g, "meio ")
    .replace(/(^|\s)0\s*%\s*(?=[a-z])/g, "$1sem ")
    .replace(/(\d)\s+(kg|gr?|lt?|cl|ml)\b/g, "$1$2")
    .replace(/[^a-z0-9.,]+/g, " ")
    .trim();
}

function tokenize(text: string): string[] {
  return normalize(text).split(" ").filter(Boolean);
}

/** Minimal Portuguese plural folding: "bolachas" -> "bolacha", "ovos" -> "ovo". */
function stem(word: string): string {
  return word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
}

export function queryTerms(query: string): string[] {
  const terms = tokenize(query).filter((t) => !STOPWORDS.has(t));
  return terms.length ? terms : tokenize(query);
}

function termMatches(term: string, words: string[]): boolean {
  const t = stem(term);
  return words.some((w) => w === term || stem(w) === t || (term.length >= 4 && w.startsWith(term)));
}

/**
 * Relevance of a product for a query, in [0, 1]: the share of query terms found in the
 * product's name or brand, with a small bonus when the terms appear as a phrase in the name.
 * A value >= 1 means every term matched.
 */
export function relevance(query: string, name: string, brand?: string): number {
  const terms = queryTerms(query);
  if (!terms.length) return 1;
  const words = tokenize(`${name} ${brand ?? ""}`);
  const matched = terms.filter((t) => termMatches(t, words)).length;
  let score = matched / terms.length;
  if (matched === terms.length && terms.length > 1 && normalize(name).includes(terms.join(" "))) {
    score += 0.1;
  }
  return Math.round(score * 100) / 100;
}

export const isFullMatch = (score: number) => score >= 1;
