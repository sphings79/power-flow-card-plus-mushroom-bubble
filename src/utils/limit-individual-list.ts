/**
 * Caps the individual device list to the `max` highest ranked entries. The entries
 * that stay keep their incoming order, so the configured sorting still applies.
 * No cap when `max` is unset or not a non-negative number.
 */
export const limitIndividualList = <T>(items: T[], rank: (item: T) => number, max?: number | string | null): { shown: T[]; rest: T[] } => {
  const limit = max === undefined || max === null || max === "" ? NaN : Math.floor(Number(max));
  if (!Number.isFinite(limit) || limit < 0 || items.length <= limit) return { shown: items, rest: [] };

  const top = new Set(
    items
      .map((item, index) => ({ index, value: rank(item) }))
      .sort((a, b) => b.value - a.value || a.index - b.index)
      .slice(0, limit)
      .map(({ index }) => index)
  );
  return { shown: items.filter((_, index) => top.has(index)), rest: items.filter((_, index) => !top.has(index)) };
};
