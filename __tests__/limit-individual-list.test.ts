import { describe, expect, test } from "@jest/globals";
import { limitIndividualList } from "../src/utils/limit-individual-list";

const items = [5, 40, 10, 30];
const rank = (n: number) => n;

describe("limitIndividualList", () => {
  test.each([undefined, null, "", -1, "abc"])("keeps everything for %p", (max) => {
    expect(limitIndividualList(items, rank, max)).toEqual({ shown: items, rest: [] });
  });

  test("keeps the highest entries in their incoming order", () => {
    expect(limitIndividualList(items, rank, 2)).toEqual({ shown: [40, 30], rest: [5, 10] });
  });

  test("shows nothing for 0", () => {
    expect(limitIndividualList(items, rank, 0)).toEqual({ shown: [], rest: items });
  });

  test("keeps the earlier entry on a tie", () => {
    const tied = [{ id: "a" }, { id: "b" }];
    expect(limitIndividualList(tied, () => 1, 1).shown).toEqual([{ id: "a" }]);
  });
});
