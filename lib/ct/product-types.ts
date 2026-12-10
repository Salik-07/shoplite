import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { ct } from "@/lib/ct/client";
import { env } from "@/lib/env";

/** attribute name → { label, values: enum key → label }, e.g. "search-color" → { "Search Color", { gray: "Gray" } } */
export type AttributeLabels = Record<string, { label: string; values: Record<string, string> }>;

/**
 * Human-readable names for attributes and their enum values.
 *
 * commercetools: a Product Type is the "schema" of a product: it defines which
 * attributes exist and, for an enum (`lenum` = localized enum), its allowed values.
 * Products and Product Search only store the value's *key* ("gray"); the label
 * ("Gray", "Grau") lives on the Product Type, so we read it from there.
 *
 * The same attribute can appear in several product types (here "Furniture and decor"
 * and "Product sets"), so their values are merged.
 */
export async function getAttributeLabels(): Promise<AttributeLabels> {
  "use cache";
  cacheLife("hours");
  cacheTag("product-types");

  const { CTP_LOCALE } = env();
  const { body } = await ct().productTypes().get({ queryArgs: { limit: 100 } }).execute();

  const labels: AttributeLabels = {};
  for (const type of body.results) {
    for (const attr of type.attributes ?? []) {
      const entry = (labels[attr.name] ??= {
        label: attr.label[CTP_LOCALE] ?? Object.values(attr.label)[0] ?? attr.name,
        values: {},
      });
      const t = attr.type;
      // Plain enums have a string label, localized enums (lenum) a { locale: label } map.
      if (t.name === "enum") for (const v of t.values) entry.values[v.key] = v.label;
      if (t.name === "lenum") {
        for (const v of t.values) entry.values[v.key] = v.label[CTP_LOCALE] ?? Object.values(v.label)[0] ?? v.key;
      }
    }
  }
  return labels;
}
