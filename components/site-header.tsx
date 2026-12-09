import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { CategoryNav } from "@/components/category-nav";

/**
 * Logo, category menu (from commercetools, cached) and cart icon.
 * Still to come (Day 2): the cart item count, read from the session cookie inside <Suspense>.
 */
export function SiteHeader() {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4">
        <Link href="/" className="text-xl font-semibold tracking-tight">
          ShopLite
        </Link>

        <CategoryNav />

        <Link
          href="/cart"
          aria-label="Cart"
          className="relative rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ShoppingBag className="size-5" />
        </Link>
      </div>
    </header>
  );
}
