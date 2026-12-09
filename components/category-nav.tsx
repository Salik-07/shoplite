import { Suspense } from "react";
import { ActiveNavLinks, NavLinks, type NavLinkItem } from "@/components/nav-links";
import { getTopCategories } from "@/lib/ct/categories";

/**
 * Header menu: "Shop all" + the top-level categories from commercetools.
 *
 * A Server Component: it runs on our server, so the browser gets plain HTML links
 * and never talks to commercetools. getTopCategories() is cached ('use cache'),
 * so the links are part of the prerendered page.
 *
 * Highlighting the current category needs the URL, which isn't known when
 * prerendering. So the prerendered HTML has the plain links (the fallback) and
 * <ActiveNavLinks> swaps in the highlighted version in the browser.
 */
export async function CategoryNav() {
  const categories = await getTopCategories();
  const links: NavLinkItem[] = [
    { href: "/shop", label: "Shop all", category: null },
    ...categories.map((c) => ({
      href: `/shop?category=${encodeURIComponent(c.slug)}`,
      label: c.name,
      category: c.slug,
    })),
  ];

  return (
    <nav aria-label="Main" className="flex flex-1 items-center gap-6 text-sm">
      <Suspense fallback={<NavLinks links={links} />}>
        <ActiveNavLinks links={links} />
      </Suspense>
    </nav>
  );
}
