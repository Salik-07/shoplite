# ShopLite — commercetools 3-Day Build: Progress Tracker

**Goal:** A small online **home goods** store (ShopLite) that runs entirely on commercetools. It's a custom Next.js (App Router) + TypeScript app whose server side is the BFF, so commercetools credentials never reach the browser. It's done when the [Done checklist](#done-checklist) passes on the Vercel URL.

**Source plan:** [docs/commercetools-3-day-build-plan.pdf](docs/commercetools-3-day-build-plan.pdf)

**Legend:** `[ ]` todo · `[~]` in progress · `[x]` done · `[-]` skipped · ⚙️ = changed from the PDF (see Decisions)

**How we work:** Claude writes the code and explains the commercetools concept behind each step; you review and test. Claude ticks the boxes and adds to the progress log.

> **Current focus:** Day 1 done ✅ (guide PDF updated). Next: Day 2: cart, discounts, accounts.

---

## Tech stack

One Next.js app in TypeScript. Its server side is the BFF, so commercetools credentials never reach the browser.

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript | Pages, server code and API routes in one project |
| UI | Tailwind CSS + shadcn/ui | Clean pages fast, without writing much CSS |
| commercetools client | `@commercetools/platform-sdk` + `@commercetools/ts-client` | Official typed SDK; handles OAuth tokens |
| BFF layer | Server Components, Server Actions, Route Handlers | All commercetools calls run on the server |
| Session | httpOnly cookies via `iron-session` (cart ID, customer ID) | Keeps the cart across page loads; simple sign-in state |
| Validation | Zod | Checks form input (address, sign-up) before calling the API |
| Search | commercetools Product Search API | Built-in search, facets and filters; no extra search service |
| Payment | Mock payment service writing to the Payments API | Teaches the Payment model without a payment provider account (Stripe test mode is a stretch goal) |
| API Extension host | A Route Handler in the same app, on the ⚙️ Vercel prod URL (no ngrok) | commercetools needs a public HTTPS URL |
| Order events | ⚙️ commercetools **Messages API**, read on a password-protected admin page (`/admin/events`) | Shows every `OrderCreated` event with no cloud account or queue. A Pub/Sub Subscription is a stretch goal |
| Hosting | Vercel (free Hobby plan) | One-command deploys of a Next.js app |
| Admin | commercetools Merchant Center | Manage products, prices, discounts, orders |
| API testing | Postman or Bruno | Try calls before we code them |
| Tests | ⚙️ Vitest | Unit tests for `money.ts` and the cart-check handler |
| Tooling | Node.js LTS, pnpm, Git + GitHub | Standard setup |

### Folder structure
All commercetools calls live in `lib/ct/`, so pages never talk to the SDK directly.

```
shoplite/
├─ app/
│  ├─ page.tsx                       home: featured categories
│  ├─ shop/page.tsx                  shop page: search, filters, grid
│  ├─ p/[slug]/page.tsx              product page
│  ├─ cart/page.tsx                  cart + discount code
│  ├─ checkout/page.tsx              address, shipping, payment
│  ├─ order/[id]/page.tsx            order confirmation
│  ├─ login/ register/ account/      customer pages (account/orders inside)
│  ├─ admin/events/page.tsx          ⚙️ OrderCreated events from the Messages API (password-protected)
│  └─ api/
│     └─ extensions/cart-check/route.ts   API Extension endpoint
├─ lib/
│  ├─ ct/
│  │  ├─ client.ts     SDK client (server only)
│  │  ├─ products.ts   search, product by slug, categories
│  │  ├─ cart.ts       create, add/remove, discount code
│  │  ├─ customer.ts   sign up, sign in
│  │  ├─ checkout.ts   address, shipping, payment, order
│  │  ├─ messages.ts   ⚙️ OrderCreated messages
│  │  └─ money.ts      centAmount formatting
│  └─ session.ts       iron-session cookie helpers
├─ components/         ProductCard, Filters, CartLine, …
├─ scripts/
│  ├─ setup-project.ts      ⚙️ turn on Product Search + Messages
│  ├─ register-extension.ts
│  └─ delete-extension.ts   ⚙️
├─ docs/               ⚙️ the source PDF
├─ plan.md
├─ CLAUDE.md           ⚙️ (Day 1)
└─ .env.local
```

---

## Decisions & adjustments

| # | Decision | Why |
|---|----------|-----|
| 1 | ⚙️ **ShopLite is a home goods store, not clothing** (decided 2026-12-07). It uses the B2C Lifestyle & Home sample data as it is. The nav uses the sample data's top-level categories (e.g. furniture, kitchen, decor) instead of Women/Men. The "size" filter becomes whatever variant attributes the products really have (e.g. color/finish/material). The done-checklist search term becomes a home item (e.g. "chair"). | Importing a clothing catalog would cost ~2–3 h and teach nothing new (the Import API is a stretch goal). The commercetools concepts are the same either way. |
| 2 | ⚙️ **Deploy to Vercel on Day 1** and keep production deploys going after that. The API Extension points at the **production** URL. **No ngrok** (it's blocked on this Mac and not needed); to test the extension, push and let Vercel deploy (~30 s). | Takes the risk out of Day 3. Vercel preview URLs are behind deployment protection by default, so commercetools can't call them. |
| 3 | ⚙️ **Create the app in this folder** (`pnpm create next-app .`), with the PDF moved to `docs/`. | Avoids a nested `shoplite/shoplite`. |
| 4 | ⚙️ **Add the `view_messages` scope** to the `storefront-bff` client. | The app reads order events from the Messages API (decision #10) without the admin client. |
| 5 | ⚙️ **Day 0 data check:** the chosen country/currency must have prices, a shipping zone and a tax rate. | Otherwise prices are missing and `matchingCart()` returns no shipping methods. |
| 6 | ⚙️ **Cookies are written only in Server Actions / Route Handlers.** | Next.js App Router rule: Server Components can't set cookies. |
| 7 | ⚙️ **`/admin/events` is protected by `ADMIN_TOKEN`** (replaces the Pub/Sub `EVENTS_TOKEN`) and shows only order number, total and time. | A message holds the whole order (email, addresses), and the site is public. |
| 8 | ⚙️ **The API Extension handler stays tiny** (no dependencies). There's a `scripts/delete-extension.ts` for debugging. | commercetools gives the extension about 2 s, and Vercel cold starts eat into that. If it fails, every cart call fails. |
| 9 | ⚙️ **Light tests with Vitest:** `money.ts` and the cart-check handler. | Cheap safety net on the two pieces of pure logic. |
| 10 | ⚙️ **Order events use the Messages API, not a Subscription + Google Cloud Pub/Sub** (decided 2026-12-07). commercetools records every `OrderCreated` message; `/admin/events` reads them with `messages().get()`. **Messages must be turned on in the project first** (`changeMessagesConfiguration`). | No Google Cloud account or card needed. Subscriptions only send to managed queues (Pub/Sub, SQS, SNS, EventBridge, Azure Service Bus/Event Grid, Confluent Cloud), not Redis, self-hosted Kafka or plain webhooks, and a queue would add about an hour of cloud setup. The PDF accepts this as the event check. Pub/Sub moves to the stretch goals. |
| 11 | ⚙️ **Product Search returns IDs only; product data comes from a second call** (decided 2026-12-09): `POST /products/search` → IDs + total (+ facets), then `GET /product-projections?where=id in (...)` with `priceCurrency`/`priceCountry`, re-sorted into the search order. | The PDF's `productProjectionParameters` was **deprecated by commercetools on 2025-12-11** and will be removed; their migration guide recommends this two-step pattern (or GraphQL). |

**Project settings (fill in on Day 0):**
- Region: `us-central1.gcp` (GCP, Americas; Vercel functions stay on the default `iad1`)  · Project key: `shoplite-dev`
- Locale: `en-US`  · Country: `US`  · Currency: `USD`  (project also has en-GB/de-DE, GB/DE, EUR/GBP; zones: **USA** = US, **EU and UK** = DE+GB)
- Vercel prod URL: **https://shoplite-five.vercel.app**
- Done-checklist search term: `chair`  · Facet attributes: `search-color` (12 values, on 131/144 variants), `search-finish` (7 values, on 66/144), both `lenum` and searchable
- Nav (top-level categories): **Home Decor · Furniture · Kitchen · New Arrivals** (29 categories, 3 levels deep). Variant picker: color (`color-label`) and, on bedding/planters, `size`. See `pnpm inspect:catalog`.

---

## Day 0 — Before you start (~1 h)

You do steps 1–3 and 6–8 yourself. Claude can do steps 4–5 with scripts once `.env.local` exists, and does step 9 with you on Day 1. The Merchant Center's labels change sometimes: if a screen doesn't match, tell Claude what you see.

### 1. Start the free trial (~10 min)
- [x] Sign up on the commercetools free trial page. You'll land in the **Merchant Center** (the admin website).
- [x] **Pick a region.** (chose `us-central1.gcp`, GCP Americas) It goes into every API URL and **can't be changed later**. Pick one near you:
  - Europe → `europe-west1.gcp`
  - North America → `us-central1.gcp`
- *Why it matters:* we'll put Vercel's server region near it, because commercetools only waits about 2 s for our API Extension.
- *Note:* the trial lasts **60 days**. After that the API stops working, so the code lives in Git.

### 2. Create the project with sample data (~10 min)
- [x] Choose a **project key**, e.g. `shoplite-dev`. (chose `shoplite-dev`) It's lowercase and **permanent**.
- [x] When asked about sample data, choose **B2C: Lifestyle and Home** (products, categories, prices, shipping methods, taxes, customers).
- [x] Wait until products show up under **Products**. Loading can take a few minutes. (117 products, product type "Furniture and decor")
- [x] Click **Index my product catalog now** on the Products page (indexes the catalog so the Merchant Center can search it). *Note:* commercetools turns indexing off after **30 days without searches**; if search stops working, turn it on again.

### 3. Note the project settings (~5 min)
- [x] In **Settings → Project settings**, look at the languages, countries and currencies.
- [x] Pick **one of each** and write it in the Project settings table above. Probably `en-US` / `US` / `USD`; if not, take what the sample data uses most (e.g. `en-GB` / `DE` / `EUR`).

### 4. ⚙️ Check the data covers that country (~5 min, or Claude scripts it)
- [x] Open any product → **Variants → Prices**: there's a price in your currency for that country (or for all countries).
- [x] **Settings → Project settings**: a **Zone** includes your country, and **Shipping methods** and **Tax categories** cover it.
- *Why it matters:* without this, products show no price and checkout finds no shipping methods.
- ✅ 2026-12-08, checked by `pnpm setup:project`: all 144 variants (117 products) have a USD/US price; zone **USA** = US; shipping **Standard $500** (free above $10,000) and **Express $750**; tax **"Standard Tax Category"**: US 20% *included in price*, plus NY 4% / NC 4.75% *added* for those states; 29 categories. *Note:* the sample shipping rates really are $500/$750 (furniture prices), so it's not a bug.

### 5. Turn on Product Search and Messages (~2 min, Claude scripts it)
Both are **off** in a new project. Claude runs `scripts/setup-project.mts` with `pnpm setup:project` (admin client) as soon as `.env.local` has credentials:
- [x] Product Search: `{"action":"changeProductSearchIndexingEnabled","enabled":true,"mode":"ProductsSearch"}` (or **Settings → Project settings → Storefront search**, if your Merchant Center shows it).
- [x] ⚙️ Messages: `{"action":"changeMessagesConfiguration","messagesConfiguration":{"enabled":true,"deleteDaysAfterCreation":15}}`. *Why early:* commercetools only records messages **after** this is on, so orders placed before it would never show on `/admin/events`.

### 6. Create the two API clients (~10 min)
Go to **Settings → Developer settings → Create new API client**.

- [x] **a) `storefront-bff`**: the app uses this one. Tick only these scopes:

  | In the UI (roughly) | Scope |
  |---|---|
  | Products: View, plus Published products | `view_products`, `view_published_products` |
  | Categories: View | `view_categories` |
  | Orders: Manage (this also covers **carts**) | `manage_orders` |
  | Customers: Manage | `manage_customers` |
  | Payments: Manage | `manage_payments` |
  | Shipping methods: View | `view_shipping_methods` |
  | Messages: View ⚙️ | `view_messages` |

- [x] **b) `admin-setup`**: choose the **Admin client** template (all scopes). Only `scripts/` uses it.
- [x] For **each** client, download the credentials in **Environment Variables (.env)** format and keep the files safe.
- ⚠️ **The client secret is shown only once.** Never paste secrets into chat; they go straight into `.env.local`.

### 7. Install the missing tools (~5 min)
- [x] Node.js LTS: v24 installed
- [x] Git: installed
- [x] Homebrew: installed
- [x] pnpm: v12.26.0, installed with `corepack enable pnpm --install-directory ~/.local/bin` (Homebrew belongs to another account, so `brew install` isn't available to this user)
- [x] *(Optional)* Postman: already installed. When creating the **admin-setup** API client, you can also download its credentials in **Postman** format and import them as a Postman environment. Put secrets only in the **Current value** column (it stays on this Mac; **Initial value** syncs to Postman's cloud).

### 8. Create the accounts (~10 min)
- [x] **GitHub**: `Salik-07`
- [x] **Vercel**: signed up with email; the GitHub app has access to `shoplite` (Hobby plan)
- [-] **Google Cloud**: not needed. Order events use the Messages API (decision #10).

### 9. `.env.local` (Day 1, with Claude)
- [x] Claude created `.env.local` (from `.env.example`, permissions 600). **You:** paste the `CTP_*` and `CTP_ADMIN_*` values from the downloaded files.
- [x] Random `SESSION_SECRET`, `EXTENSION_SECRET` and ⚙️ `ADMIN_TOKEN` generated on your machine (never printed).
- [x] The 11 app variables added in Vercel (Preview + Production): 6 as **Config** (project key, region, scopes, locale, country, currency), 5 as **Secret** (client ID/secret, session, extension, admin token). `CTP_ADMIN_*` stays on the Mac only.
- Never put a `NEXT_PUBLIC_` prefix on these, or they'd be sent to the browser.
  ```
  CTP_PROJECT_KEY=  CTP_REGION=  CTP_CLIENT_ID=  CTP_CLIENT_SECRET=  CTP_SCOPES=
  CTP_LOCALE=  CTP_COUNTRY=  CTP_CURRENCY=
  SESSION_SECRET=   (32+ chars)
  EXTENSION_SECRET=
  ADMIN_TOKEN=      ⚙️ (password for /admin/events)
  CTP_ADMIN_CLIENT_ID=  CTP_ADMIN_CLIENT_SECRET=   (scripts only)
  ```

### ✅ When Day 0 is done, send Claude (no secrets):
Your region, project key, the language/country/currency you picked, and confirmation that both API clients exist.

---

## Day 1 — Setup & catalog

**By the end of Day 1:** a shopper can browse categories, search and filter the catalog, and open any product page.

### Morning: project setup (~3 h)
- [x] ⚙️ Moved the PDF to `docs/`; created the app (Next.js **16.5**, React 19.3, Tailwind 4.3, Cache Components on); added shadcn/ui (Base UI flavour).
- [x] Installed `@commercetools/platform-sdk` 9.9, `@commercetools/ts-client` 5.2, `iron-session` 9.1, `zod` 4.6, `server-only`, ⚙️ `vitest` 5.1.
- [x] ⚙️ `git init`, first commit `d72f3d2` on `main` (identity set for this repo only), remote `origin` = github.com/Salik-07/shoplite (public). ✅ Pushed to GitHub. ✅ Connected to Vercel (GitHub app limited to selected repos, now including `shoplite`), skeleton **deployed to production** (25 s build, auto-deploys on every push to `main`). Prod URL **https://shoplite-five.vercel.app** is public (HTTP 200, no login wall). The commercetools env vars get added once we have credentials (tracked in Day 0 step 9).
- [x] ⚙️ `CLAUDE.md`: commands (dev/build/test/deploy), folder layout, and the project rules (all commercetools calls go in `lib/ct/`; no `NEXT_PUBLIC_` secrets; admin client only in `scripts/`; cookies only in Server Actions/Route Handlers; keep `plan.md` updated).
- [x] `lib/ct/client.ts`: one server-only SDK client (client-credentials flow) built from the env vars, validated by `lib/env.ts` (zod). ✅ Works: the header menu loads through it.
- [x] `lib/ct/money.ts`: format `centAmount` using `fractionDigits` (1999 → $19.99), with ⚙️ 6 unit tests (all passing).
- [x] Layout: header, footer, empty cart icon, home page. Also `lib/session.ts` (iron-session cookie helper).
- [x] Header menu: top-level categories via `categories().get()` (`where: parent is not defined`, sorted by `orderHint`) → ⚙️ `/shop?category=<slug>` (readable URLs; `/shop` maps slug → id). `lib/ct/categories.ts` (`'use cache'` + `cacheLife('hours')` + `cacheTag('categories')`), `components/category-nav.tsx`. Checked in the browser; prod build prerenders `/` as static (revalidate 1h).
- [x] ⚙️ Look at the sample data's product types and attributes, then pick 1–2 facet attributes and the checklist search term (write them above).

### Afternoon: shop page & product page (~4 h)
- [x] `/shop`: Product Search `products().search().post()` with `limit`/`offset` pagination → IDs; then ⚙️ Product Projections `where: id in (...)` with `priceCurrency` + `priceCountry` for names, slugs, images, prices (`lib/ct/products.ts`). Grid of 12 + `?page=N` pagination (`components/product-card.tsx`, `components/pagination.tsx`), `next/image` with `remotePatterns` for the sample-data host. Checked in the browser.
- [x] Search box (full-text on name), category filter, sort by price or name. `fullText` on `name` (`mustMatch: all`); `?category=<slug>` → id via `getCategoryBySlug` (query predicate with input variable `var.slug`) → `exact` on `categoriesSubTree`; sort by `name` (with `language`) or `variants.prices.centAmount` (`mode: min` + a sort filter on USD/US prices). Toolbar = GET form (`components/shop-toolbar.tsx`), sort keys in `lib/sort.ts`. Active category highlighted in the header (`components/nav-links.tsx`, `useSearchParams` in `<Suspense>`, so `/` stays static).
- [x] Facets for 1–2 attributes, with counts beside the checkboxes. `search-color` + `search-finish` (`lenum`, field `variants.attributes.<name>.key`): `distinct` facets counting products, ticked values in `postFilter` (counts stay put) + each facet's `filter` = the other facet's choices. Labels from the Product Types (`lib/ct/product-types.ts`). Checkboxes in `components/facet-filters.tsx`, URL `?color=blue&color=gray`.
- [x] `/p/[slug]`: `productProjections().get()` with `where` on the slug in our locale, plus `priceCurrency`/`priceCountry`. `getProductBySlug` (`slug(en-US = :slug)` + `var.slug`, cached minutes); page shows images, name, price (incl. the sample Product Discount), description, `productspec` details; 404 for unknown slugs. `generateStaticParams` prerenders the first 12 products, the rest render on first visit then stay cached. Shared `components/price.tsx`.
- [x] Product page: images, name, description, variant picker from the attributes, selected variant's price, stock from `variant.availability`. All variants loaded at once; picker = attributes that differ between variants (`color-label` with `color-code` swatches, `size`, `type`); switching is client-side (`components/product-view.tsx`): images, price, SKU, stock. Stock: no `availability` = not tracked (shown as nothing), `isOnStock: false` = Out of stock, ≤ 5 = Only N left. Clickable thumbnails.
- [x] Deploy and check on Vercel. `d62beea` live on https://shoplite-five.vercel.app (auto-deploy from `main`), using the Vercel env vars. Checked: home + menu; `/shop` 117 · `chair` 10 · Furniture 44 · Blue 7 · price sort; `/p/charcoal-chair` $84.15 ~~$99.00~~ In stock; bedsheet picker + SKU; red-modern-painting Out of stock; unknown slug → 404 + `noindex`; image optimizer serves WebP (8 KB instead of the multi-MB original).

**Concepts:** Product Types, Products & variants, staged vs current, price selection, Categories, Product Search, inventory.

---

## Day 2 — Cart, discounts & customer accounts

**By the end of Day 2:** a shopper can fill a cart, apply a discount code, create an account and sign in without losing their cart.

### Morning: cart (~3.5 h)
- [ ] First "Add to cart" creates a cart (`carts().post()`, currency + country); its ID is saved in an httpOnly iron-session cookie (⚙️ from a Server Action).
- [ ] `addLineItem` (`sku` + `quantity`); every update sends the cart's current `version`.
- [ ] `/cart`: list line items, `changeLineItemQuantity`, `removeLineItem`, subtotal and total.
- [ ] Item count on the header cart icon.
- [ ] Handle `409 Conflict`: reload the cart and retry once.

### Midday: discounts (~1 h)
- [ ] MC: Cart Discount "10% off the cart" (requires a code) and Discount Code `WINTER10`.
- [ ] MC: create or find a Product Discount on one product; show the struck-through original price on the shop and product pages.
- [ ] `/cart` code field → `addDiscountCode`; show the discounted total and a clear message for an invalid code.

### Afternoon: customer accounts (~3 h)
- [ ] `/register`: `customers().post()` with email, password, name and `anonymousCart` = the current cart.
- [ ] `/login`: `login().post()` with email, password and `anonymousCart` (commercetools merges the guest cart).
- [ ] Customer ID in the session cookie; sign-out clears it.
- [ ] `/account`: name, email, saved addresses.
- [ ] Deploy and check on Vercel.

**Concepts:** cart lifecycle, update actions, optimistic concurrency (`version`), Cart Discounts vs Product Discounts, Discount Codes, Customers, anonymous cart merge.

---

## Day 3 — Checkout, orders & integrations

**By the end of Day 3:** a shopper can place a paid order, an API Extension enforces a business rule, every new order shows up as an `OrderCreated` event (⚙️ Messages API), and the app is live on Vercel.

### Morning: checkout & orders (~3.5 h)
- [ ] `/checkout` step 1: address form (Zod) → `setShippingAddress` + `setBillingAddress`.
- [ ] Step 2: `shippingMethods().matchingCart()` → `setShippingMethod`; show the shipping cost, tax (`taxedPrice`) and final total.
- [ ] Step 3, mock payment: a Payment with `amountPlanned` = cart total and an `Authorization` transaction in state `Success` → `addPayment`.
- [ ] Place the order: `orders().post()` with the cart reference and `version`; clear the cart cookie.
- [ ] `/order/[id]`: confirmation page (order number, items, total).
- [ ] `/account/orders`: the customer's orders, newest first (`where: customerId="..."`).

### Afternoon: API Extension, order events, admin (~3.5 h)
- [ ] **API Extension:** `app/api/extensions/cart-check/route.ts`. Check the `Authorization` header against `EXTENSION_SECRET`; return `400` with `InvalidInput` if any quantity is over 10, else `200 {"actions":[]}`. ⚙️ Unit test.
- [ ] `scripts/register-extension.ts` (admin-setup client), ⚙️ pointing at the **Vercel prod URL**; plus ⚙️ `scripts/delete-extension.ts`.
- [ ] The cart UI shows the extension's error when adding an 11th item.
- [ ] ⚙️ **Order events (Messages API):** `lib/ct/messages.ts` queries `messages().get()` with `where: type="OrderCreated"`, newest first (`sort: createdAt desc`).
- [ ] ⚙️ `/admin/events`: lists the latest `OrderCreated` events (order number, total, time, link to the order), protected by `ADMIN_TOKEN`. Shows no customer data.
- [ ] ⚙️ Check: place an order, then see its event on `/admin/events` within a few seconds.
- [ ] **Merchant Center as admin:** set the order to Confirmed and the shipment to Shipped; change a price; set one variant's stock to 0; check that the storefront shows all of it.
- [ ] ⚙️ Final deploy: Vercel env vars all set, the Extension points at the prod URL.

**Concepts:** shipping & tax calculation, the Payment model, cart → order, order & shipment states, API Extensions (synchronous, inside the request) vs Messages/Subscriptions (asynchronous, after the change), Merchant Center operations.

---

## Done checklist

Run end to end on the **Vercel URL**:

- [ ] Search ⚙️ "`chair`", filter by ⚙️ color (`search-color`), open a product, pick a variant.
- [ ] Add 2 items as a guest, apply `WINTER10`, see 10% off.
- [ ] Try to set a quantity of 11 and see the "Max 10" error.
- [ ] Sign in and see the same cart, now owned by the customer.
- [ ] Check out: address, shipping, mock payment, order placed.
- [ ] See the order in My orders and in the Merchant Center.
- [ ] See the OrderCreated event on ⚙️ `/admin/events` (Messages API).
- [ ] Mark the order Shipped in the MC and see the new state in My orders.

## Stretch goals

- [ ] Replace the mock payment with Stripe test mode, or try commercetools Checkout.
- [ ] Rebuild the product page with the GraphQL API and compare it with REST.
- [ ] Wishlist with Shopping Lists.
- [ ] Customer-scoped tokens and the `/me` endpoints instead of a server session.
- [ ] A second country/currency with Stores and Channels.
- [ ] Load your own products with the Import API.
- [ ] ⚙️ Push order events instead of reading them: a **Subscription** for `OrderCreated` → Google Cloud Pub/Sub (or AWS SNS / Azure Event Grid) → push to an `/api/events` Route Handler (needs a cloud account with billing).

---

## Gotchas (from the PDF)

| Problem | Fix |
|---|---|
| Price missing on products | Always pass `priceCurrency` + `priceCountry` (on the Product Projections call that loads the search results). |
| Prices 100× too big | `centAmount / 10^fractionDigits`. |
| Name or slug `undefined` | Use the project's locale key, e.g. `name['en-US']`. |
| `409 Conflict` | Stale `version`: reload and retry. |
| Search 400 "not enabled" | Run `changeProductSearchIndexingEnabled` (projects created after 31 Aug 2026 can't use Product Projection Search). |
| New product not in search yet | Indexing delay; Product Projections shows it right away. |
| Every cart call fails | The API Extension is down or slow: keep it fast, or delete it while debugging. |
| API fails after day 60 | The trial ended: keep the code in Git and start a new trial project. |
| ⚙️ `/admin/events` is empty after an order | Messages are off: run `scripts/setup-project.ts`. Only orders placed **after** turning them on are recorded. |

Keep the client secret on the server; use the admin-setup client only in scripts.

---

## Progress log

| Date | Done | Notes / blockers |
|------|------|------------------|
| 2026-12-07 | Read the PDF, agreed the adjustments, created `plan.md` | Next: Day 0 setup in the commercetools Merchant Center |
| 2026-12-07 | Decided ShopLite is a home goods store (decision #1) | The exact facets and search term get picked on Day 1, after looking at the sample data |
| 2026-12-07 | Installed pnpm 12.26.0 in `~/.local/bin`; ngrok blocked by the Mac's security software, so we skip it | Day 0 step 7 done; the Extension and Pub/Sub use the Vercel URL only |
| 2026-12-07 | Day 1 skeleton: Next.js 16.5 app, shadcn/ui, libraries, `lib/env.ts`, `lib/ct/client.ts`, `lib/ct/money.ts` + tests, `lib/session.ts`, layout, `.env.local` with generated secrets, `CLAUDE.md`, `git init` | typecheck, lint, 6/6 tests and the production build all pass. Waiting on: a Git identity for the first commit, commercetools credentials, GitHub/Vercel accounts |
| 2026-12-07 | First commit `d72f3d2` pushed to GitHub (public repo Salik-07/shoplite); Vercel connected; skeleton deployed to https://shoplite-five.vercel.app | Auto-deploy on push to `main`. Next: commercetools credentials, then categories and the shop page |
| 2026-12-07 | Switched order events from Subscription + Google Cloud Pub/Sub to the **Messages API** (decision #10); `EVENTS_TOKEN` renamed to `ADMIN_TOKEN` | No Google Cloud account needed. Messages must be turned on in the project (Day 0 step 5) |
| 2026-12-07 | Created the visual guide `docs/ShopLite-How-It-Works.pdf` (22 pages, 23 diagrams; source `docs/guide/guide.html`) | Update it when the design changes (e.g. after Day 1 settles the facets) |
| 2026-12-08 | commercetools trial account created (GCP Americas, `us-central1.gcp`) | Day 0 step 1 done. Next: project + sample data, API clients, `.env.local` |
| 2026-12-08 | Project `shoplite-dev` created with B2C Lifestyle & Home sample data (117 products) | Day 0 step 2 done. Next: index the catalog, note settings (step 3), API clients (step 6) |
| 2026-12-08 | Catalog indexed in the Merchant Center; chose `en-US` / `US` / `USD` (zone "USA" covers US) | Day 0 step 3 done; `.env.local` defaults already match. Next: API clients (step 6) |
| 2026-12-08 | Both API clients created, `.env.local` filled in. Wrote `scripts/setup-project.mts` (`pnpm setup:project`): turned on **Product Search** (Activated) and **Messages** (15 days); data check all green using the storefront-bff client (prices, zone, shipping, tax, categories, messages) | Day 0 steps 4–7 and 9 done. The app's credentials and scopes are proven. Next: Vercel env vars, then inspect product types → facets, category menu, `/shop` |
| 2026-12-09 | Vercel env vars added (6 Config + 5 Secret). `scripts/inspect-catalog.mts` (`pnpm inspect:catalog`): 3 product types, 117 products / 144 variants, 29 categories. Picked facets `search-color` + `search-finish`, search term `chair`, nav = 4 top-level categories. Shared script client moved to `scripts/lib/ct.mts` | Day 0 fully done. Next: header menu, `/shop`, product page |
| 2026-12-09 | Header category menu from commercetools (4 top-level categories), cached with `'use cache'`; first real use of `ct()` | Verified locally in the browser + `pnpm build` (`/` static, revalidate 1h). Next: `/shop` |
| 2026-12-09 | `/shop` step 1: `lib/ct/products.ts` `searchProducts({page})`: Product Search → IDs, then Product Projections with price selection (decision #11, replaces the deprecated `productProjectionParameters`) | Probed with the app's client: 117 products, USD prices, images. Guide PDF diagram still shows the old call, update later |
| 2026-12-09 | `/shop` step 2: product grid, tiles with `next/image`, `?page=N` pagination | Checked in the browser |
| 2026-12-09 | `/shop` step 3: search box, category filter (slug → id, sub-categories included), sort (relevance / price / name), active category in the header | Query shapes probed first (chair = 10, Furniture = 44, price sort filtered to USD/US). typecheck, lint, build (`/` static, `/shop` ◐), 6/6 tests pass. Reviewed + checked in the browser by the user |
| 2026-12-10 | `/shop` step 4: Color + Finish facets with counts (`distinct` facets, `postFilter`, per-facet `filter`), labels from Product Types | Reviewed + checked in the browser by the user. Next: product page `/p/[slug]` |
| 2026-12-10 | Step 5: product page `/p/[slug]` (slug lookup, images, price incl. sample Product Discount, description, `productspec` details, 404), 12 pages prerendered via `generateStaticParams` | Reviewed + checked in the browser by the user. Next: variant picker + stock (step 6) |
| 2026-12-10 | Step 6: variant picker (attributes that differ: color with swatches, size, type), per-variant images/price/SKU, stock from `availability`, clickable thumbnails | Reviewed + checked in the browser by the user. Next: deploy and check Day 1 on Vercel |
| 2026-12-10 | Step 7: Day 1 live on Vercel (`d62beea`), checked page by page (counts, discount price, picker, stock, 404, WebP images) | Checked on Vercel by the user. **Day 1 done.** Next: fix the guide PDF's search diagram, then Day 2 |
| 2026-12-10 | Guide PDF v2: §7 / Figure 6 now shows the two-step search (Product Search → IDs, then Product Projections), Figure 9 the client-side variant picker; end-to-end footnote and roadmap updated | Reviewed by the user. Next: Day 2 (cart, discounts, accounts) |
