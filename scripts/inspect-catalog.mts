/**
 * Read-only tour of the sample catalog, to choose facets, the nav and a search term.
 *
 *   pnpm inspect:catalog
 *
 * Uses the storefront-bff client, so it only sees what the app can see.
 */
import type { Attribute, ProductVariant } from "@commercetools/platform-sdk";
import { apiFor, locale } from "./lib/ct.mts";

const api = apiFor("CTP");
const loc = (v: Record<string, string> | undefined) => (v ? (v[locale] ?? Object.values(v)[0]) : "");

// 1. Product types = the schema of a product (which attributes it has).
const { body: types } = await api.productTypes().get({ queryArgs: { limit: 50 } }).execute();
console.log(`\nPRODUCT TYPES (${types.total})`);
for (const t of types.results) {
  console.log(`\n  "${t.name}" (key: ${t.key ?? "-"})`);
  for (const a of t.attributes ?? []) {
    const kind = a.type.name === "set" ? `set of ${a.type.elementType.name}` : a.type.name;
    console.log(
      `    - ${a.name.padEnd(24)} ${kind.padEnd(16)} label "${loc(a.label)}"${a.isSearchable ? "  [searchable]" : ""}${
        a.attributeConstraint !== "None" ? `  [${a.attributeConstraint}]` : ""
      }`,
    );
  }
}

// 2. Attribute values actually used across all published variants.
const { body: products } = await api
  .productProjections()
  .get({ queryArgs: { staged: false, limit: 500 } })
  .execute();
const variants: ProductVariant[] = products.results.flatMap((p) => [p.masterVariant, ...p.variants]);

const show = (value: unknown): string => {
  if (value == null) return "∅";
  if (Array.isArray(value)) return value.map(show).join(" + ");
  if (typeof value === "object") {
    const o = value as Record<string, unknown>;
    if ("label" in o) return typeof o.label === "string" ? o.label : loc(o.label as Record<string, string>);
    if ("centAmount" in o) return `${o.centAmount} ${o.currencyCode}`;
    if ("typeId" in o) return `→${o.typeId}`;
    return loc(o as Record<string, string>) || JSON.stringify(o);
  }
  return String(value);
};

const usage = new Map<string, Map<string, number>>();
for (const v of variants) {
  for (const a of v.attributes ?? ([] as Attribute[])) {
    const counts = usage.get(a.name) ?? new Map<string, number>();
    const key = show(a.value).slice(0, 40);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    usage.set(a.name, counts);
  }
}
console.log(`\nATTRIBUTE VALUES in use (${variants.length} variants of ${products.total} products)`);
for (const [name, counts] of [...usage].sort((a, b) => b[1].size - a[1].size)) {
  const used = [...counts.values()].reduce((s, n) => s + n, 0);
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8);
  console.log(
    `  ${name.padEnd(24)} on ${String(used).padStart(3)}/${variants.length} variants, ${String(counts.size).padStart(3)} distinct: ${top
      .map(([k, n]) => `${k} (${n})`)
      .join(", ")}${counts.size > 8 ? ", …" : ""}`,
  );
}

// 3. Variants: what differs between variants of the same product?
const multi = products.results.filter((p) => p.variants.length > 0);
console.log(`\nMULTI-VARIANT PRODUCTS: ${multi.length} of ${products.total}`);
for (const p of multi.slice(0, 5)) {
  const all = [p.masterVariant, ...p.variants];
  const differing = (p.masterVariant.attributes ?? [])
    .map((a) => a.name)
    .filter((n) => new Set(all.map((v) => show(v.attributes?.find((x) => x.name === n)?.value))).size > 1);
  console.log(`  "${loc(p.name)}": ${all.length} variants, differ by: ${differing.join(", ") || "(nothing in attributes)"}`);
}

// 4. Category tree, with how many products sit directly in each category.
const { body: cats } = await api.categories().get({ queryArgs: { limit: 500, sort: "orderHint asc" } }).execute();
const perCat = new Map<string, number>();
for (const p of products.results) for (const c of p.categories) perCat.set(c.id, (perCat.get(c.id) ?? 0) + 1);
const children = (parentId?: string) => cats.results.filter((c) => c.parent?.id === parentId);
console.log(`\nCATEGORIES (${cats.total})`);
const print = (parentId: string | undefined, depth: number) => {
  for (const c of children(parentId)) {
    console.log(`  ${"  ".repeat(depth)}${depth ? "└ " : ""}${loc(c.name)}  (slug: ${loc(c.slug)}, ${perCat.get(c.id) ?? 0} products)`);
    print(c.id, depth + 1);
  }
};
print(undefined, 0);

// 5. Common words in product names: candidates for the checklist search term.
const words = new Map<string, number>();
for (const p of products.results) {
  for (const w of new Set(loc(p.name).toLowerCase().match(/[a-z]{4,}/g) ?? [])) words.set(w, (words.get(w) ?? 0) + 1);
}
console.log(
  `\nCOMMON NAME WORDS: ${[...words]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([w, n]) => `${w} (${n})`)
    .join(", ")}\n`,
);
