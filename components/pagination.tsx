import Link from "next/link";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";

/**
 * Previous / Next links for /shop. Each page is its own URL (?page=2), so pages can be
 * shared, bookmarked and opened in a new tab. `params` keeps the other filters in the link.
 */
export function Pagination({
  page,
  pageCount,
  params,
}: {
  page: number;
  pageCount: number;
  params: URLSearchParams;
}) {
  if (pageCount <= 1) return null;

  const hrefFor = (p: number) => {
    const next = new URLSearchParams(params);
    if (p === 1) next.delete("page");
    else next.set("page", String(p));
    const qs = next.toString();
    return qs ? `/shop?${qs}` : "/shop";
  };

  const link = (p: number, label: string, disabled: boolean) =>
    disabled ? (
      <span className={cn(buttonVariants({ variant: "outline" }), "pointer-events-none opacity-50")}>{label}</span>
    ) : (
      <Link href={hrefFor(p)} className={buttonVariants({ variant: "outline" })}>
        {label}
      </Link>
    );

  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-4">
      {link(page - 1, "Previous", page <= 1)}
      <span className="text-sm text-muted-foreground">
        Page {page} of {pageCount}
      </span>
      {link(page + 1, "Next", page >= pageCount)}
    </nav>
  );
}
