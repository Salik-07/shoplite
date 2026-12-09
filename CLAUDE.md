@AGENTS.md

# ShopLite

A demo **home goods** store on commercetools: a custom Next.js 16 (App Router, Cache Components) + TypeScript storefront whose server side is the BFF. It's a learning project, so explain the commercetools concept behind each change.

- Progress tracker: `plan.md` (keep the checkboxes, "Current focus" and progress log up to date)
- Source plan: `docs/commercetools-3-day-build-plan.pdf`

## Commands

```bash
pnpm dev          # local dev server (http://localhost:3000)
pnpm build        # production build (also validates Cache Components rules)
pnpm typecheck    # tsc --noEmit
pnpm lint         # eslint
pnpm test         # vitest run
pnpm setup:project # enable Product Search + Messages, check prices/shipping/tax (admin client; safe to re-run)
pnpm inspect:catalog # read-only tour of product types, attribute values, categories (storefront-bff client)
```

Visual guide: `docs/ShopLite-How-It-Works.pdf` is generated from `docs/guide/guide.html` (inline SVG diagrams). After changing the HTML, regenerate it with:
`"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-pdf-header-footer --virtual-time-budget=5000 --print-to-pdf="$PWD/docs/ShopLite-How-It-Works.pdf" "file://$PWD/docs/guide/guide.html"`

pnpm lives in `~/.local/bin` (installed via corepack). Homebrew isn't usable by this user. We don't use ngrok (it's blocked on this Mac): the API Extension is tested on the Vercel prod URL. Order events come from the Messages API (no Subscription or Google Cloud).

## Layout

- `app/`: pages, Server Actions, Route Handlers (`app/api/extensions/cart-check`), the admin events page (`app/admin/events`, Messages API)
- `lib/ct/`: **all** commercetools calls (`client.ts` = the one SDK client; `money.ts` = centAmount formatting)
- `lib/env.ts`: zod-validated server env (lazy, so builds work without credentials)
- `lib/session.ts`: iron-session cookie (cartId, customerId only)
- `components/`: UI (shadcn/ui on Base UI in `components/ui`; `cn` comes from the `cn` package)
- `scripts/`: one-off setup scripts using the **admin-setup** client

## Rules

- Pages and components never import the SDK directly: go through `lib/ct/*`.
- Never put secrets in a `NEXT_PUBLIC_*` variable; never print `.env.local` values.
- The admin-setup client (`CTP_ADMIN_*`) is used only in `scripts/`, never by the app.
- Cookies are written only in Server Actions / Route Handlers; reading cookies happens inside `<Suspense>` (Cache Components).
- Always pass price selection (`priceCurrency` + `priceCountry`) from `env()`. Product Search returns IDs only: load product data with Product Projections `where: id in (...)` + price selection. Don't use Product Search's `productProjectionParameters` (deprecated Dec 2025).
- Cart/order updates send the current `version`; on 409, reload and retry once.
- Keep the API Extension handler tiny and dependency-free (commercetools gives it ~2 s).
- Catalog facets and the nav follow the B2C Lifestyle & Home sample data; don't assume clothing attributes like size.
