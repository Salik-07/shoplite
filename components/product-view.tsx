"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import { cn } from "cn";
import { Price } from "@/components/price";
import { buttonVariants } from "@/components/ui/button";
import type { ProductDetail, ProductImage, ProductVariantDetail } from "@/lib/ct/products";

/**
 * The interactive part of the product page: gallery, price, variant picker, stock.
 *
 * The server sends every variant up front (it's one product, a few KB), so picking
 * a color or size just switches which variant is shown: instant, no request.
 * Starts on the master variant. `children` = the server-rendered description and
 * details, placed under the picker.
 */
export function ProductView({
  product,
  locale,
  children,
}: {
  product: ProductDetail;
  locale: string;
  children?: ReactNode;
}) {
  const [variantId, setVariantId] = useState(product.variants[0].id);
  const variant = product.variants.find((v) => v.id === variantId) ?? product.variants[0];

  return (
    <div className="grid gap-10 md:grid-cols-2">
      {/* key: a new variant starts its gallery on its first image. */}
      <Gallery key={variant.id} images={variant.images} />

      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">{product.name}</h1>
          <Price price={variant.price} discounted={variant.discounted} locale={locale} className="text-xl" />
          {variant.sku && <p className="text-xs text-muted-foreground">SKU {variant.sku}</p>}
        </div>

        {product.options.length > 0 && (
          <VariantPicker product={product} current={variant} onSelect={setVariantId} />
        )}
        <StockStatus stock={variant.stock} />

        {/* Day 2: add to cart (with this variant's id). */}
        {children}
      </div>
    </div>
  );
}

function Gallery({ images }: { images: ProductImage[] }) {
  const [index, setIndex] = useState(0);
  const main = images[index] ?? images[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="relative aspect-square overflow-hidden rounded-lg bg-muted">
        {main ? (
          <Image
            src={main.url}
            alt={main.alt}
            fill
            sizes="(min-width: 768px) 50vw, 100vw"
            preload // the main image is what people look at first: fetch it early
            className="object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-sm text-muted-foreground">No image</div>
        )}
      </div>
      {images.length > 1 && (
        <ul className="grid grid-cols-4 gap-4">
          {images.map((img, i) => (
            <li key={img.url}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show image ${i + 1}`}
                aria-pressed={i === index}
                className={cn(
                  "relative block aspect-square w-full overflow-hidden rounded-md bg-muted ring-offset-2",
                  i === index ? "ring-2 ring-foreground" : "opacity-70 hover:opacity-100",
                )}
              >
                <Image src={img.url} alt="" fill sizes="(min-width: 768px) 12vw, 25vw" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * One row of buttons per option (Color, Size…). Clicking a value picks the variant
 * that has it *and* keeps your other choices; if that combination doesn't exist,
 * it picks the first variant with that value (those buttons are dimmed).
 */
function VariantPicker({
  product,
  current,
  onSelect,
}: {
  product: ProductDetail;
  current: ProductVariantDetail;
  onSelect: (id: number) => void;
}) {
  const { options, variants } = product;

  return (
    <div className="flex flex-col gap-4">
      {options.map((opt) => {
        const values = [...new Set(variants.map((v) => v.options[opt.attribute]).filter(Boolean))];
        return (
          <fieldset key={opt.attribute} className="flex flex-col gap-2">
            <legend className="mb-2 text-sm">
              <span className="font-medium">{opt.label}:</span> {current.options[opt.attribute]}
            </legend>
            <div className="flex flex-wrap gap-2">
              {values.map((value) => {
                const hasValue = (v: ProductVariantDetail) => v.options[opt.attribute] === value;
                const keepsOthers = (v: ProductVariantDetail) =>
                  options.every((o) => o.attribute === opt.attribute || v.options[o.attribute] === current.options[o.attribute]);
                const exact = variants.find((v) => hasValue(v) && keepsOthers(v));
                const target = exact ?? variants.find(hasValue)!;
                const selected = current.options[opt.attribute] === value;
                const swatch = opt.attribute === "color-label" ? target.colorCode : undefined;

                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelect(target.id)}
                    className={cn(
                      buttonVariants({ variant: selected ? "default" : "outline", size: "lg" }),
                      "px-3",
                      !exact && "opacity-50",
                      target.stock?.inStock === false && "line-through",
                    )}
                  >
                    {swatch && (
                      <span
                        aria-hidden
                        className="size-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: swatch }}
                      />
                    )}
                    {value}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}

/**
 * Stock comes from commercetools Inventory, as the variant's `availability`.
 * No availability = stock isn't tracked for this SKU, so we don't claim anything.
 */
function StockStatus({ stock }: { stock?: ProductVariantDetail["stock"] }) {
  if (!stock) return null;
  if (!stock.inStock) return <p className="text-sm font-medium text-red-600">Out of stock</p>;
  if (stock.quantity !== undefined && stock.quantity <= 5) {
    return <p className="text-sm font-medium text-amber-600">Only {stock.quantity} left</p>;
  }
  return <p className="text-sm text-green-700">In stock</p>;
}
