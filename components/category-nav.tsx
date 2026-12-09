import Link from "next/link";
import { getTopCategories } from "@/lib/ct/categories";

const linkClass = "text-muted-foreground hover:text-foreground";

/**
 * Header menu: "Shop all" + the top-level categories from commercetools.
 *
 * A Server Component: it runs on our server, so the browser gets plain HTML links
 * and never talks to commercetools. getTopCategories() is cached ('use cache'),
 * so this doesn't need <Suspense> and becomes part of the prerendered page.
 */
export async function CategoryNav() {
  const categories = await getTopCategories();

  return (
    <nav aria-label="Main" className="flex flex-1 items-center gap-6 text-sm">
      <Link href="/shop" className={linkClass}>
        Shop all
      </Link>
      {categories.map((c) => (
        <Link key={c.id} href={`/shop?category=${encodeURIComponent(c.slug)}`} className={linkClass}>
          {c.name}
        </Link>
      ))}
    </nav>
  );
}
