import { describe, expect, it } from "vitest";
import { MAX_LIST_ITEMS } from "../src/lib/list";
import { mergeRestored, type ListEntry } from "../src/components/shopping-list";

const e = (key: string, qty = 1): ListEntry => ({ key, query: key, label: key, qty });

describe("undo of clearing the list", () => {
  it("brings back everything that was cleared", () => {
    expect(mergeRestored([], [e("a"), e("b", 3)])).toEqual([e("a"), e("b", 3)]);
  });

  it("keeps products added after clearing, without duplicates", () => {
    expect(mergeRestored([e("b", 5), e("c")], [e("a"), e("b", 3)])).toEqual([e("a"), e("b", 5), e("c")]);
  });

  it("never goes over the list limit", () => {
    const removed = Array.from({ length: MAX_LIST_ITEMS }, (_, i) => e(`r${i}`));
    expect(mergeRestored([e("new")], removed)).toHaveLength(MAX_LIST_ITEMS);
  });
});
