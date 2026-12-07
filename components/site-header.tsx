import Link from "next/link";
import { ShoppingBag } from "lucide-react";

/**
 * Static for now. Next steps (once commercetools credentials exist):
 * - category links from the Categories API (cached with 'use cache'),
 * - the cart item count, read from the session cookie inside <Suspense>.
 */
export function SiteHeader() {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4">
        <Link href="/" className="text-xl font-semibold tracking-tight">
          ShopLite
        </Link>

        <nav aria-label="Main" className="flex flex-1 items-center gap-6 text-sm">
          <Link href="/shop" className="text-muted-foreground hover:text-foreground">
            Shop all
          </Link>
        </nav>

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
