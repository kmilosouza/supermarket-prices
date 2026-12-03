// Continente, Auchan and Pingo Doce all run on Salesforce Commerce Cloud,
// which exposes the same "Search-UpdateGrid" endpoint returning product tiles as HTML.

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

export async function fetchSearchGrid(
  gridUrl: string,
  query: string,
  { size = 24, signal }: { size?: number; signal?: AbortSignal } = {},
): Promise<string> {
  const url = new URL(gridUrl);
  url.searchParams.set("q", query);
  url.searchParams.set("start", "0");
  url.searchParams.set("sz", String(size));
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, "Accept-Language": "pt-PT,pt;q=0.9" },
    signal,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`o site respondeu com erro (HTTP ${res.status}).`);
  return res.text();
}
