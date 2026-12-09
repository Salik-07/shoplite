import type { Metadata } from "next";
import { Suspense } from "react";
import { Pagination } from "@/components/pagination";
import { ProductCard } from "@/components/product-card";
import { ShopToolbar } from "@/components/shop-toolbar";
import { getCategoryBySlug } from "@/lib/ct/categories";
import { PAGE_SIZE, searchProducts } from "@/lib/ct/products";
import { env } from "@/lib/env";
import { parseSort } from "@/lib/sort";

export const metadata: Metadata = { title: "Shop" };

/**
 * /shop: the product grid, driven entirely by the URL:
 *   ?category=furniture  → only that category (and its sub-categories)
 *   ?q=chair             → full-text search on the name
 *   ?sort=price-asc      → sort order (see lib/sort.ts)
 *   ?page=2              → pagination
 *
 * The URL is only known when a request arrives, so with Cache Components everything
 * that depends on it renders inside <Suspense>: the page frame is sent at once,
 * the heading, toolbar and grid stream in right after.
 */
export default function ShopPage({ searchParams }: PageProps<"/shop">) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10">
      <Suspense fallback={<ShopSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/shop">, "searchParams">) {
  const sp = await searchParams;
  const page = Number(first(sp.page)) || 1;
  const q = (first(sp.q) ?? "").trim().slice(0, 100);
  const slug = first(sp.category);
  const sort = parseSort(first(sp.sort));

  // The URL has the category slug; Product Search needs its ID.
  const category = slug ? await getCategoryBySlug(slug) : null;
  if (slug && !category) {
    return (
      <>
        <h1 className="text-3xl font-semibold tracking-tight">Shop all</h1>
        <p className="text-muted-foreground">We couldn&apos;t find that category.</p>
      </>
    );
  }

  // Cached per (page, text, category, sort): see lib/ct/products.ts.
  const { products, total, pageCount } = await searchProducts({
    page,
    text: q || undefined,
    categoryId: category?.id,
    sort,
  });
  const { CTP_LOCALE } = env();

  // Pagination links keep the current filters and only change ?page.
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (key !== "page") for (const v of [value ?? []].flat()) params.append(key, v);
  }

  const from = (page - 1) * PAGE_SIZE + 1;
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{category?.name ?? "Shop all"}</h1>
      {/* key: a fresh form whenever the URL changes, so the inputs show the new values. */}
      <ShopToolbar key={`${q}|${slug}|${sort}`} q={q} category={category?.slug} sort={sort} />

      {products.length === 0 ? (
        <p className="text-muted-foreground">
          {q ? <>No products match &ldquo;{q}&rdquo;.</> : "No products found."}
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Showing {from}–{from + products.length - 1} of {total} products
            {q && <> for &ldquo;{q}&rdquo;</>}
          </p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} locale={CTP_LOCALE} />
              </li>
            ))}
          </ul>
          <Pagination page={page} pageCount={pageCount} params={params} />
        </>
      )}
    </>
  );
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function ShopSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="h-9 w-48 animate-pulse rounded bg-muted" />
      <div className="h-9 w-full animate-pulse rounded bg-muted sm:w-80" />
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: PAGE_SIZE }, (_, i) => (
          <li key={i} className="flex flex-col gap-3">
            <div className="aspect-square animate-pulse rounded-lg bg-muted" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-4 w-1/4 animate-pulse rounded bg-muted" />
          </li>
        ))}
      </ul>
    </div>
  );
}
