import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <section className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-24">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
        Home goods, simply.
      </h1>
      <p className="max-w-xl text-lg text-muted-foreground">
        Furniture, kitchen and decor for every room. A demo store running on commercetools.
      </p>
      <Link href="/shop" className={buttonVariants({ size: "lg" })}>
        Browse the shop
      </Link>
    </section>
  );
}
