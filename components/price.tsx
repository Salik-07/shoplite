import { cn } from "cn";
import { formatMoney, type Money } from "@/lib/ct/money";

/**
 * A price as commercetools selected it for our currency + country.
 * With a Product Discount, `discounted` is the price to pay and the original is
 * shown struck through.
 */
export function Price({
  price,
  discounted,
  locale,
  className,
}: {
  price?: Money;
  discounted?: Money;
  locale: string;
  className?: string;
}) {
  if (!price) return <p className={cn("text-muted-foreground", className)}>Price unavailable</p>;

  return (
    <p className={className}>
      {discounted ? (
        <>
          <span className="font-medium text-red-600">{formatMoney(discounted, locale)}</span>{" "}
          <span className="text-muted-foreground line-through">{formatMoney(price, locale)}</span>
        </>
      ) : (
        <span>{formatMoney(price, locale)}</span>
      )}
    </p>
  );
}
