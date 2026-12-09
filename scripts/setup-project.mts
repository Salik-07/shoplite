/**
 * Day 0 steps 4–5: turn on Product Search + Messages, then check the sample data
 * covers our country (prices, shipping, tax).
 *
 *   pnpm setup:project
 *
 * Safe to run again: it only changes settings that are still off.
 *
 * Two API clients, on purpose (least privilege):
 * - admin-setup (CTP_ADMIN_*): changes Project settings and reads zones/tax. Scripts only.
 * - storefront-bff (CTP_CLIENT_*): reads what the app will read. If these checks pass,
 *   the app's own credentials and scopes work.
 */
import type { Project, ProjectUpdateAction } from "@commercetools/platform-sdk";
import { apiFor, country, currency, locale, projectKey, region } from "./lib/ct.mts";

const admin = apiFor("CTP_ADMIN");
const bff = apiFor("CTP");

const ok = (msg: string) => console.log(`  ✅ ${msg}`);
let problems = 0;
const bad = (msg: string) => {
  problems++;
  console.log(`  ❌ ${msg}`);
};

// ---------------------------------------------------------------------------
// 1. Project settings (admin client)
// ---------------------------------------------------------------------------
async function updateProject(actions: (p: Project) => ProjectUpdateAction[]): Promise<Project> {
  // Optimistic concurrency: send the version we read; on 409 re-read and retry once.
  for (let attempt = 1; ; attempt++) {
    const { body: project } = await admin.get().execute();
    const todo = actions(project);
    if (todo.length === 0) return project;
    try {
      const { body } = await admin.post({ body: { version: project.version, actions: todo } }).execute();
      return body;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 409 && attempt === 1) continue;
      throw e;
    }
  }
}

console.log(`\nProject "${projectKey}" (${region})`);

const project = await updateProject((p) => {
  const actions: ProjectUpdateAction[] = [];
  const search = p.searchIndexing?.productsSearch?.status;
  if (search !== "Activated" && search !== "Indexing") {
    actions.push({ action: "changeProductSearchIndexingEnabled", enabled: true, mode: "ProductsSearch" });
  }
  if (!p.messages.enabled) {
    actions.push({
      action: "changeMessagesConfiguration",
      messagesConfiguration: { enabled: true, deleteDaysAfterCreation: 15 },
    });
  }
  if (actions.length) console.log(`  → sending: ${actions.map((a) => a.action).join(", ")}`);
  return actions;
});

const searchStatus = project.searchIndexing?.productsSearch?.status ?? "unknown";
if (searchStatus === "Activated") ok("Product Search: Activated");
else console.log(`  ⏳ Product Search: ${searchStatus} (indexing runs in the background; re-run this script to see "Activated")`);
if (project.messages.enabled) ok(`Messages: on (kept ${project.messages.deleteDaysAfterCreation ?? "?"} days)`);
else bad("Messages: still off");

for (const [label, list, wanted] of [
  ["Languages", project.languages, locale],
  ["Countries", project.countries, country],
  ["Currencies", project.currencies, currency],
] as const) {
  if (list.includes(wanted)) ok(`${label}: ${list.join(", ")} (we use ${wanted})`);
  else bad(`${label}: ${list.join(", ")}: ${wanted} is missing`);
}

// ---------------------------------------------------------------------------
// 2. Data check
// ---------------------------------------------------------------------------
console.log(`\nData check for ${country} / ${currency} / ${locale}`);

// Prices (storefront-bff): price selection picks one price per variant, or none.
const { body: products } = await bff
  .productProjections()
  .get({ queryArgs: { staged: false, limit: 500, priceCurrency: currency, priceCountry: country } })
  .execute();
const variants = products.results.flatMap((p) => [p.masterVariant, ...p.variants]);
const priced = variants.filter((v) => v.price);
const unpricedProducts = products.results.filter((p) => !p.masterVariant.price);
if (priced.length === variants.length) {
  ok(`Prices: all ${variants.length} variants of ${products.total} published products have a ${currency} price for ${country}`);
} else {
  bad(`Prices: ${priced.length}/${variants.length} variants priced; e.g. no price on ${unpricedProducts
    .slice(0, 3)
    .map((p) => p.key ?? p.id)
    .join(", ")}`);
}
const example = products.results.find((p) => p.masterVariant.price);
if (example?.masterVariant.price) {
  const { centAmount, fractionDigits, currencyCode } = example.masterVariant.price.value;
  console.log(
    `     e.g. "${example.name[locale] ?? Object.values(example.name)[0]}" → centAmount ${centAmount}, fractionDigits ${fractionDigits} = ${(centAmount / 10 ** fractionDigits).toFixed(fractionDigits)} ${currencyCode}`,
  );
}

// Zone (admin: zones need view_project_settings, which the app doesn't have).
const { body: zones } = await admin.zones().get({ queryArgs: { where: `locations(country="${country}")` } }).execute();
if (zones.count > 0) ok(`Zone: ${zones.results.map((z) => `"${z.name}"`).join(", ")} contains ${country}`);
else bad(`Zone: no zone contains ${country}`);

// Shipping methods (storefront-bff): which methods ship to this country, in this currency?
const { body: shipping } = await bff
  .shippingMethods()
  .matchingLocation()
  .get({ queryArgs: { country, currency } })
  .execute();
if (shipping.count > 0) {
  ok(`Shipping methods for ${country}: ${shipping.results
    .map((m) => {
      const rate = m.zoneRates.flatMap((z) => z.shippingRates).find((r) => r.price.currencyCode === currency);
      if (!rate) return `${m.name} (no ${currency} rate)`;
      const money = (c: number) => (c / 10 ** rate.price.fractionDigits).toFixed(2);
      return `${m.name} (${money(rate.price.centAmount)} ${currency}${
        rate.freeAbove ? `, free above ${money(rate.freeAbove.centAmount)}` : ""
      })`;
    })
    .join(", ")}`);
} else bad(`Shipping methods: none match ${country} + ${currency}`);

// Tax (admin): a tax category needs a rate for our country, or line items can't be taxed.
const { body: taxes } = await admin.taxCategories().get({ queryArgs: { limit: 100 } }).execute();
const taxForCountry = taxes.results.filter((t) => t.rates.some((r) => r.country === country));
if (taxForCountry.length > 0) {
  ok(`Tax categories with a ${country} rate: ${taxForCountry
    .map((t) => {
      const rates = t.rates.filter((r) => r.country === country);
      const fmt = (r: (typeof rates)[number]) =>
        `${(r.amount * 100).toFixed(2).replace(/\.?0+$/, "")}%${r.includedInPrice ? " incl." : " added"}`;
      const countryWide = rates.find((r) => !r.state);
      const perState = rates.filter((r) => r.state);
      return `"${t.name}": ${countryWide ? `country-wide ${fmt(countryWide)}` : "NO country-wide rate"}${
        perState.length ? `; states: ${perState.map((r) => `${r.state} ${fmt(r)}`).join(", ")}` : ""
      }`;
    })
    .join(", ")}`);
} else bad(`Tax: no tax category has a rate for ${country}`);

// Categories + Messages (storefront-bff): proves the remaining app scopes work.
const { body: categories } = await bff.categories().get({ queryArgs: { limit: 1 } }).execute();
ok(`Categories readable by the app: ${categories.total} in total`);
const { body: messages } = await bff.messages().get({ queryArgs: { limit: 1 } }).execute();
ok(`Messages readable by the app (${messages.total ?? messages.count} so far)`);

console.log(problems === 0 ? "\nAll good.\n" : `\n${problems} problem(s) above.\n`);
process.exitCode = problems === 0 ? 0 : 1;
