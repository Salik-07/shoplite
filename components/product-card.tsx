import Image from "next/image";
import Link from "next/link";
import type { ProductCard as ProductCardData } from "@/lib/ct/products";
import { formatMoney } from "@/lib/ct/money";

/** One tile in the /shop grid: image, name, price. Links to the product page (/p/<slug>). */
export function ProductCard({ product, locale }: { product: ProductCardData; locale: string }) {
  const { name, slug, image, price, discounted } = product;

  return (
    <Link href={`/p/${encodeURIComponent(slug)}`} className="group flex flex-col gap-3">
      <div className="relative aspect-square overflow-hidden rounded-lg bg-muted">
        {image ? (
          <Image
            src={image.url}
            alt={image.alt}
            fill
            // Tells the browser which size to download for each screen width (matches the grid).
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-sm text-muted-foreground">No image</div>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <h2 className="text-sm font-medium leading-snug group-hover:underline">{name}</h2>
        {price ? (
          <p className="text-sm">
            {discounted ? (
              <>
                <span className="font-medium text-red-600">{formatMoney(discounted, locale)}</span>{" "}
                <span className="text-muted-foreground line-through">{formatMoney(price, locale)}</span>
              </>
            ) : (
              <span className="text-muted-foreground">{formatMoney(price, locale)}</span>
            )}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Price unavailable</p>
        )}
      </div>
    </Link>
  );
}
