import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getCatalog,
  LIDL_BLOCKED_MESSAGE,
  parseLidlItems,
  resetLidlCatalog,
  searchLidlCatalog,
} from "../src/lib/stores/lidl";

const fixture = JSON.parse(readFileSync(join(__dirname, "fixtures", "lidl.json"), "utf8"));
const HOUR = 60 * 60 * 1000;

/** Fake API: `total` products spread over pages of 60, built by cloning the fixture items. */
function pagedResponses(total: number) {
  const items = Array.from({ length: total }, (_, i) => {
    const src = fixture.items[i % fixture.items.length];
    const clone = structuredClone(src);
    clone.gridbox.data.itemId = 1000 + i;
    return clone;
  });
  return (offset: number) => ({ numFound: total, items: items.slice(offset, offset + 60) });
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("Lidl offer catalog", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.UTC(2026, 11, 3, 12));
    resetLidlCatalog();
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function run<T>(p: Promise<T>): Promise<T> {
    const settled = p.then(
      (v) => ({ ok: true as const, v }),
      (e) => ({ ok: false as const, e }),
    );
    await vi.runAllTimersAsync();
    const r = await settled;
    if (!r.ok) throw r.e;
    return r.v;
  }

  it("downloads every page with an empty query", async () => {
    const pages = pagedResponses(130);
    fetchMock.mockImplementation(async (url: URL) => json(pages(Number(url.searchParams.get("offset")))));

    const products = await run(getCatalog());

    const offsets = fetchMock.mock.calls.map(([u]) => (u as URL).searchParams.get("offset"));
    expect(offsets).toEqual(["0", "60", "120"]);
    expect(fetchMock.mock.calls.every(([u]) => (u as URL).searchParams.get("q") === "")).toBe(true);
    expect(products.length).toBeGreaterThan(100);
  });

  it("reuses a fresh copy without contacting Lidl", async () => {
    const pages = pagedResponses(10);
    fetchMock.mockImplementation(async (url: URL) => json(pages(Number(url.searchParams.get("offset")))));
    await run(getCatalog());
    fetchMock.mockClear();

    await run(getCatalog(Date.now() + 5 * HOUR));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("serves an old copy immediately and refreshes it in the background", async () => {
    const pages = pagedResponses(10);
    fetchMock.mockImplementation(async (url: URL) => json(pages(Number(url.searchParams.get("offset")))));
    const first = await run(getCatalog());
    fetchMock.mockClear();

    vi.setSystemTime(Date.now() + 7 * HOUR);
    const second = await getCatalog(); // resolves without waiting for the download
    expect(second).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reports a block after a retry, then stays quiet during the cooldown", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));

    await expect(run(getCatalog())).rejects.toThrow(LIDL_BLOCKED_MESSAGE);
    expect(fetchMock).toHaveBeenCalledTimes(2); // first try + one retry

    fetchMock.mockClear();
    await expect(run(getCatalog())).rejects.toThrow(LIDL_BLOCKED_MESSAGE);
    expect(fetchMock).not.toHaveBeenCalled();

    vi.setSystemTime(Date.now() + 6 * 60 * 1000); // cooldown over
    fetchMock.mockImplementation(async (url: URL) => json(pagedResponses(5)(Number(url.searchParams.get("offset")))));
    await expect(run(getCatalog())).resolves.toHaveLength(5);
  });

  it("keeps the pages it got when blocked part-way, and fetches the rest after the cooldown", async () => {
    const pages = pagedResponses(130);
    fetchMock.mockImplementation(async (url: URL) => {
      const offset = Number(url.searchParams.get("offset"));
      return offset === 0 ? json(pages(0)) : new Response(null, { status: 401 });
    });
    const partial = await run(getCatalog());
    expect(partial.length).toBeGreaterThan(0);
    expect(partial.length).toBeLessThanOrEqual(60);

    fetchMock.mockClear();
    await run(getCatalog()); // within cooldown: served from the partial copy, no requests
    expect(fetchMock).not.toHaveBeenCalled();

    vi.setSystemTime(Date.now() + 6 * 60 * 1000);
    fetchMock.mockImplementation(async (url: URL) => json(pages(Number(url.searchParams.get("offset")))));
    await run(getCatalog()); // returns the partial copy, refreshes in the background
    await vi.runAllTimersAsync();
    expect((await run(getCatalog())).length).toBeGreaterThan(partial.length);
  });

  it("treats a dropped connection as a block", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await expect(run(getCatalog())).rejects.toThrow(LIDL_BLOCKED_MESSAGE);
  });

  it("keeps serving the last copy when a refresh is blocked", async () => {
    fetchMock.mockImplementation(async (url: URL) => json(pagedResponses(5)(Number(url.searchParams.get("offset")))));
    const first = await run(getCatalog());

    vi.setSystemTime(Date.now() + 7 * HOUR);
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));
    expect(await run(getCatalog())).toBe(first);
    await vi.runAllTimersAsync(); // let the background refresh fail
    expect(await run(getCatalog())).toBe(first);
  });
});

describe("searchLidlCatalog", () => {
  const products = parseLidlItems(fixture);
  const now = Date.UTC(2026, 11, 3);

  it("returns products sharing a word with the query", () => {
    const names = searchLidlCatalog(products, "leite gresso", now).map((p) => p.name);
    expect(names).toContain("GRESSO Leite Meio-gordo");
    expect(names).not.toContain("A MINHA PADARIA Pudim");
  });

  it("drops offers that ended and does not leak validUntil", () => {
    const later = searchLidlCatalog(products, "leite", Date.UTC(2030, 0, 1));
    expect(later.map((p) => p.name)).not.toContain("GRESSO Leite Meio-gordo");
    expect(searchLidlCatalog(products, "leite", now).every((p) => !("validUntil" in p))).toBe(true);
  });
});
