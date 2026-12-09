"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "cn";

export type NavLinkItem = { href: string; label: string; /** ?category value; null = "Shop all" */ category: string | null };

/** The links themselves. `active` = the category slug being shown, null = "Shop all", undefined = none. */
export function NavLinks({ links, active }: { links: NavLinkItem[]; active?: string | null }) {
  return links.map((l) => {
    const isActive = l.category === active;
    return (
      <Link
        key={l.href}
        href={l.href}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "text-muted-foreground hover:text-foreground",
          isActive && "font-medium text-foreground",
        )}
      >
        {l.label}
      </Link>
    );
  });
}

/**
 * Same links, with the current one highlighted. It reads the URL in the browser
 * (useSearchParams), so the header itself can stay prerendered: only this part
 * waits for the URL, inside the <Suspense> in CategoryNav.
 */
export function ActiveNavLinks({ links }: { links: NavLinkItem[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const active = pathname === "/shop" ? (searchParams.get("category") ?? null) : undefined;
  return <NavLinks links={links} active={active} />;
}
