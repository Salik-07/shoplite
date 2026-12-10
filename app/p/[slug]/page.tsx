import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { ProductView } from "@/components/product-view";
import { getProductBySlug, searchProducts } from "@/lib/ct/products";
import { env } from "@/lib/env";

/**
 * Which product pages to build ahead of time: the first page of /shop (12 products).
 * Every other slug is rendered on its first visit and then cached, so the catalog
 * doesn't all have to be built on every deploy. (With Cache Components this list
 * must not be empty.)
 */
export async function generateStaticParams() {
  const { products } = await searchProducts();
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found" };
  return {
    title: product.metaTitle ?? product.name,
    description: product.metaDescription ?? product.description?.slice(0, 160),
  };
}

/**
 * /p/<slug>: one product.
 *
 * The page frame renders without knowing the slug. `params` is read inside
 * <Suspense>, so for a slug that wasn't built ahead of time the frame (with the
 * skeleton) is sent at once and the product streams in.
 */
export default function ProductPage({ params }: PageProps<"/p/[slug]">) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10">
      <Link href="/shop" className="flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Back to shop
      </Link>
      <Suspense fallback={<ProductSkeleton />}>
        <ProductDetails params={params} />
      </Suspense>
    </div>
  );
}

async function ProductDetails({ params }: Pick<PageProps<"/p/[slug]">, "params">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound(); // shows the 404 page

  const { CTP_LOCALE } = env();

  // ProductView (client) handles the variant picker, gallery, price and stock.
  // The description and details don't change per variant, so they stay plain
  // server-rendered HTML, passed in as children.
  return (
    <ProductView product={product} locale={CTP_LOCALE}>
      {product.description && (
        // The sample descriptions are plain text with line breaks (no HTML).
        <p className="whitespace-pre-line leading-relaxed text-muted-foreground">{product.description}</p>
      )}

      {product.specs.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="font-medium">Details</h2>
          <ul className="list-disc pl-5 text-sm text-muted-foreground">
            {product.specs.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </ProductView>
  );
}

function ProductSkeleton() {
  return (
    <div className="grid gap-10 md:grid-cols-2" aria-busy="true">
      <div className="aspect-square animate-pulse rounded-lg bg-muted" />
      <div className="flex flex-col gap-4">
        <div className="h-9 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-6 w-24 animate-pulse rounded bg-muted" />
        <div className="h-24 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
