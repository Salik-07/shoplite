import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Category } from "@commercetools/platform-sdk";
import { ct } from "@/lib/ct/client";
import { env } from "@/lib/env";

/** Just what the UI needs: plain, serializable, already in our locale. */
export type NavCategory = { id: string; name: string; slug: string };

/**
 * Top-level categories for the header menu (Home Decor, Furniture, Kitchen, New Arrivals).
 *
 * commercetools: categories form a tree through `parent`. A top-level category has
 * no parent, so we ask for `where: parent is not defined`. `orderHint` is the
 * merchant's chosen order (set in the Merchant Center), so we sort by it.
 *
 * Next.js: the menu is the same for every visitor, so it's cached ('use cache')
 * and refreshed at most hourly. The 'categories' tag lets us clear it on demand later.
 */
export async function getTopCategories(): Promise<NavCategory[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");

  const { CTP_LOCALE } = env();
  const { body } = await ct()
    .categories()
    .get({
      queryArgs: {
        where: "parent is not defined",
        sort: "orderHint asc",
        limit: 20,
      },
    })
    .execute();

  return body.results.map((c) => toNavCategory(c, CTP_LOCALE));
}

/**
 * One category by its slug (the readable part of the URL: ?category=furniture), or null.
 *
 * commercetools: URLs use the slug, but Product Search filters by category *ID*,
 * so /shop looks the ID up here. Slugs are localized, hence `slug(en-US = ...)`.
 * The value comes from the URL, so it's sent as an input variable (`:slug` +
 * `var.slug`) rather than pasted into the predicate: no quoting or injection issues.
 */
export async function getCategoryBySlug(slug: string): Promise<NavCategory | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");

  const { CTP_LOCALE } = env();
  const { body } = await ct()
    .categories()
    .get({
      queryArgs: {
        where: `slug(${CTP_LOCALE} = :slug)`,
        "var.slug": slug,
        limit: 1,
      },
    })
    .execute();

  const c = body.results[0];
  return c ? toNavCategory(c, CTP_LOCALE) : null;
}

// Names and slugs are localized: { "en-US": "Furniture", "de-DE": "Möbel", ... }
function toNavCategory(c: Category, locale: string): NavCategory {
  return {
    id: c.id,
    name: c.name[locale] ?? Object.values(c.name)[0] ?? c.key ?? c.id,
    slug: c.slug[locale] ?? Object.values(c.slug)[0] ?? c.id,
  };
}
