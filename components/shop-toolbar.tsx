"use client";

import { useRouter } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { DEFAULT_SORT, SORT_OPTIONS, type SortKey } from "@/lib/sort";

const fieldClass =
  "h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Search box + sort for /shop. Everything lives in the URL (?q=chair&sort=price-asc),
 * so results can be bookmarked, shared and reached with the back button.
 *
 * It's a plain GET form: without JavaScript the browser submits it as-is.
 * With JavaScript we build the URL ourselves to drop empty/default values, and
 * the sort applies as soon as it changes. A new search always starts at page 1
 * (we never send `page`). The current category and ticked filters ride along in
 * hidden fields (`keep`), so searching or re-sorting doesn't lose them.
 */
export function ShopToolbar({ q, sort, keep }: { q: string; sort: SortKey; keep: [name: string, value: string][] }) {
  const router = useRouter();

  function go(form: HTMLFormElement) {
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form)) {
      const v = String(value).trim();
      if (v && !(key === "sort" && v === DEFAULT_SORT)) params.append(key, v); // append: ?color=a&color=b
    }
    const qs = params.toString();
    router.push(qs ? `/shop?${qs}` : "/shop");
  }

  return (
    <form
      action="/shop"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(e.currentTarget);
      }}
      className="flex flex-wrap items-center gap-2"
    >
      {keep.map(([name, value]) => (
        <input key={`${name}=${value}`} type="hidden" name={name} value={value} />
      ))}
      <input
        type="search"
        name="q"
        defaultValue={q}
        placeholder="Search products…"
        aria-label="Search products"
        maxLength={100}
        className={`${fieldClass} w-full sm:w-64`}
      />
      <button type="submit" className={buttonVariants({ size: "lg" })}>
        Search
      </button>
      <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
        Sort
        <select
          name="sort"
          defaultValue={sort}
          onChange={(e) => go(e.currentTarget.form!)}
          className={fieldClass}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    </form>
  );
}
