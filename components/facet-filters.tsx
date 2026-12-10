"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "cn";
import type { Facet } from "@/lib/ct/products";

/**
 * The Color / Finish checkboxes with product counts. The counts and the ticked
 * state come from the server (Product Search facets); this component only turns a
 * click into a new URL, e.g. /shop?category=furniture&color=blue&color=gray.
 *
 * `query` is the current URL query (without ?page): we keep everything else and
 * always go back to page 1, since the number of results changes.
 */
export function FacetFilters({ facets, query }: { facets: Facet[]; query: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function navigate(params: URLSearchParams) {
    params.delete("page");
    const qs = params.toString();
    // A transition: the current results stay on screen (dimmed) until the new ones arrive.
    startTransition(() => router.push(qs ? `/shop?${qs}` : "/shop", { scroll: false }));
  }

  function toggle(param: string, key: string, on: boolean) {
    const params = new URLSearchParams(query);
    const values = params.getAll(param).filter((v) => v !== key);
    params.delete(param);
    for (const v of on ? [...values, key] : values) params.append(param, v);
    navigate(params);
  }

  function clear() {
    const params = new URLSearchParams(query);
    for (const f of facets) params.delete(f.param);
    navigate(params);
  }

  const anySelected = facets.some((f) => f.values.some((v) => v.selected));

  return (
    <div className={cn("flex flex-col gap-6 text-sm", pending && "opacity-60")} aria-busy={pending}>
      {anySelected && (
        <button type="button" onClick={clear} className="self-start text-muted-foreground underline hover:text-foreground">
          Clear filters
        </button>
      )}
      {facets.map((facet) =>
        facet.values.length === 0 ? null : (
          <fieldset key={facet.param} className="flex flex-col gap-2">
            <legend className="mb-2 font-medium">{facet.label}</legend>
            {facet.values.map((v) => (
              <label key={v.key} className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={v.selected}
                  onChange={(e) => toggle(facet.param, v.key, e.currentTarget.checked)}
                  className="size-4 accent-primary"
                />
                <span className="flex-1">{v.label}</span>
                <span className="text-muted-foreground tabular-nums">{v.count}</span>
              </label>
            ))}
          </fieldset>
        ),
      )}
    </div>
  );
}
