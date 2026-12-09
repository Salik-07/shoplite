/**
 * The /shop sort options. Plain data (no server code), so both the server
 * (lib/ct/products.ts turns a key into a Product Search sort) and the browser
 * (the sort <select>) can import it.
 */
export const SORT_OPTIONS = [
  { value: "relevance", label: "Relevance" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name-asc", label: "Name: A–Z" },
] as const;

export type SortKey = (typeof SORT_OPTIONS)[number]["value"];

export const DEFAULT_SORT: SortKey = "relevance";

/** Anything not in the list (a typo, a hand-edited URL) falls back to the default. */
export function parseSort(value: string | undefined): SortKey {
  return SORT_OPTIONS.some((o) => o.value === value) ? (value as SortKey) : DEFAULT_SORT;
}
