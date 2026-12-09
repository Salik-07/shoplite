import "server-only";
import { cacheLife, cacheTag } from "next/cache";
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

  // Names and slugs are localized: { "en-US": "Furniture", "de-DE": "Möbel", ... }
  return body.results.map((c) => ({
    id: c.id,
    name: c.name[CTP_LOCALE] ?? Object.values(c.name)[0] ?? c.key ?? c.id,
    slug: c.slug[CTP_LOCALE] ?? Object.values(c.slug)[0] ?? c.id,
  }));
}
