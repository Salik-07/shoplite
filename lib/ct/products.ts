import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type {
  _SearchQuery,
  ProductProjection,
  ProductVariant,
  ProductSearchFacetDistinctExpression,
  ProductSearchFacetResultBucket,
  SearchSorting,
  TypedMoney,
} from "@commercetools/platform-sdk";
import { ct } from "@/lib/ct/client";
import { getAttributeLabels } from "@/lib/ct/product-types";
import { env } from "@/lib/env";
import type { Money } from "@/lib/ct/money";
import { DEFAULT_SORT, type SortKey } from "@/lib/sort";

export const PAGE_SIZE = 12;

/**
 * The filters (facets) shown on /shop: URL param → product attribute.
 * Both are `lenum` attributes from the B2C Lifestyle & Home sample data
 * (see `pnpm inspect:catalog`). To add one, add a line here.
 */
export const FACETS = [
  { param: "color", attribute: "search-color" },
  { param: "finish", attribute: "search-finish" },
] as const;

export type FacetParam = (typeof FACETS)[number]["param"];

/** Selected values per facet, e.g. { color: ["blue", "gray"] }. */
export type FacetSelection = Partial<Record<FacetParam, string[]>>;

export type Facet = {
  param: FacetParam;
  label: string;
  values: { key: string; label: string; count: number; selected: boolean }[];
};

/** What a product tile needs: plain, serializable, already in our locale and currency. */
export type ProductCard = {
  id: string;
  name: string;
  slug: string;
  image?: { url: string; alt: string };
  /** The price commercetools selected for our currency + country (none if no price matches). */
  price?: Money;
  /** Set when a Product Discount applies (Day 2). */
  discounted?: Money;
};

export type ProductSearchResult = {
  products: ProductCard[];
  total: number;
  page: number;
  pageCount: number;
  facets: Facet[];
};

/**
 * One page of products for /shop.
 *
 * Two requests, as commercetools recommends (Product Search's old
 * `productProjectionParameters` option is deprecated):
 * 1. Product Search (POST /products/search) finds the matching product IDs, in order,
 *    plus the total count. It returns IDs only, no product data.
 * 2. Product Projections (GET /product-projections?where=id in (...)) loads those
 *    products' published data, with price selection (priceCurrency + priceCountry) so
 *    each variant gets the one `price` that applies to our shoppers.
 *
 * Facets (color, finish), the commercetools "faceted search" pattern:
 * - `query` = what the shopper searched (text, category).
 * - `facets` = "of those, how many products have each color / finish?" (the counts).
 * - `postFilter` = the ticked checkboxes. It narrows the results *after* the counts
 *   are calculated, so ticking Blue doesn't make the other colors' counts drop to 0:
 *   you can still pick Blue *or* Gray.
 * - Each facet's own `filter` applies the *other* facets' choices, so with Blue
 *   ticked the Finish counts only count blue products.
 *
 * Cached: the catalog is the same for every visitor, so each combination of
 * (page, text, category, sort, facets) is stored separately; the arguments are the cache key.
 */
export async function searchProducts({
  page = 1,
  text,
  categoryId,
  sort = DEFAULT_SORT,
  selected = {},
}: {
  page?: number;
  /** Full-text search on the product name, e.g. "chair". */
  text?: string;
  /** Only products in this category or any of its sub-categories. */
  categoryId?: string;
  sort?: SortKey;
  /** Ticked facet values. Within a facet: any of them (OR). Across facets: all (AND). */
  selected?: FacetSelection;
} = {}): Promise<ProductSearchResult> {
  "use cache";
  cacheLife("minutes");
  cacheTag("products");

  const { CTP_LOCALE, CTP_CURRENCY, CTP_COUNTRY } = env();
  const current = Math.max(1, Math.floor(page));

  // The query: every condition must match.
  const conditions: _SearchQuery[] = [];
  if (text) {
    // Full-text: the name is split into words, in our language; "all" = every word must be found.
    conditions.push({ fullText: { field: "name", language: CTP_LOCALE, value: text, mustMatch: "all" } });
  }
  if (categoryId) {
    // categoriesSubTree: in this category *or below it* (Furniture also finds Chairs, Beds…).
    conditions.push({ exact: { field: "categoriesSubTree", value: categoryId } });
  }

  // One filter per facet with ticked values: "has any of these keys".
  const facetFilters = FACETS.flatMap((f) => {
    const values = selected[f.param] ?? [];
    return values.length ? [{ param: f.param, query: attributeIn(f.attribute, values) }] : [];
  });

  const facets: ProductSearchFacetDistinctExpression[] = FACETS.map((f) => ({
    distinct: {
      name: f.param,
      field: `variants.attributes.${f.attribute}.key`,
      fieldType: "lenum", // attributes aren't standard fields, so say their type
      level: "products", // count products, not variants
      limit: 50,
      filter: allOf(facetFilters.filter((ff) => ff.param !== f.param).map((ff) => ff.query)),
    },
  }));

  // 1. Search: which products, in which order, how many in total, and the facet counts.
  const [{ body: search }, labels] = await Promise.all([
    ct()
      .products()
      .search()
      .post({
        body: {
          query: allOf(conditions),
          postFilter: allOf(facetFilters.map((ff) => ff.query)),
          facets,
          sort: toSearchSort(sort, CTP_LOCALE, CTP_CURRENCY, CTP_COUNTRY),
          limit: PAGE_SIZE,
          offset: (current - 1) * PAGE_SIZE,
        },
      })
      .execute(),
    getAttributeLabels(),
  ]);

  // 2. Load the data for those IDs.
  const ids = search.results.map((r) => r.id);
  const products = await getProductCards(ids);

  return {
    products,
    total: search.total,
    page: current,
    pageCount: Math.max(1, Math.ceil(search.total / PAGE_SIZE)),
    facets: FACETS.map((f) => {
      const result = search.facets?.find((r) => r.name === f.param) as ProductSearchFacetResultBucket | undefined;
      const names = labels[f.attribute];
      const picked = selected[f.param] ?? [];
      const counts = new Map((result?.buckets ?? []).map((b) => [b.key, b.count]));
      // Show every value that has products, plus ticked ones with none (so they can be unticked).
      const keys = new Set([...counts.keys(), ...picked]);
      return {
        param: f.param,
        label: names?.label.replace(/^Search /, "") ?? f.param, // "Search Color" → "Color"
        values: [...keys]
          .map((key) => ({
            key,
            label: names?.values[key] ?? key,
            count: counts.get(key) ?? 0,
            selected: picked.includes(key),
          }))
          // Alphabetical, so values don't jump around when counts change.
          .sort((a, b) => a.label.localeCompare(b.label)),
      };
    }),
  };
}

/** Product has a variant whose (lenum) attribute key is any of `values`. */
function attributeIn(attribute: string, values: string[]): _SearchQuery {
  return { exact: { field: `variants.attributes.${attribute}.key`, fieldType: "lenum", values } };
}

/** Combine conditions with AND: none → no condition, one → itself. */
function allOf(conditions: _SearchQuery[]): _SearchQuery | undefined {
  return conditions.length > 1 ? { and: conditions } : conditions[0];
}

/**
 * Our sort key → Product Search `sort`. No sort means "by relevance score"
 * (best text match first when searching).
 */
function toSearchSort(sort: SortKey, locale: string, currency: string, country: string): SearchSorting[] | undefined {
  switch (sort) {
    case "name-asc":
      // Names are localized, so say which language to sort by.
      return [{ field: "name", language: locale, order: "asc" }];
    case "price-asc":
    case "price-desc":
      return [
        {
          field: "variants.prices.centAmount",
          order: sort === "price-asc" ? "asc" : "desc",
          // A product has many variants, each with many prices: sort by its cheapest one…
          mode: "min",
          // …counting only the prices our shoppers can actually get (USD, US).
          filter: {
            and: [
              { exact: { field: "variants.prices.currencyCode", value: currency } },
              { exact: { field: "variants.prices.country", value: country } },
            ],
          },
        },
      ];
    default:
      return undefined;
  }
}

/** 2. Load product data for the given IDs and return it in the same order. */
async function getProductCards(ids: string[]): Promise<ProductCard[]> {
  if (ids.length === 0) return [];
  const { CTP_LOCALE, CTP_CURRENCY, CTP_COUNTRY } = env();

  const { body } = await ct()
    .productProjections()
    .get({
      queryArgs: {
        where: `id in (${ids.map((id) => JSON.stringify(id)).join(",")})`,
        staged: false, // published data only (what shoppers may see)
        limit: ids.length,
        priceCurrency: CTP_CURRENCY,
        priceCountry: CTP_COUNTRY,
        localeProjection: [CTP_LOCALE], // only our language, smaller response
      },
    })
    .execute();

  // The query doesn't keep the search order, so put results back in it.
  const byId = new Map(body.results.map((p) => [p.id, p]));
  return ids.flatMap((id) => {
    const p = byId.get(id);
    return p ? [toCard(p, CTP_LOCALE)] : [];
  });
}

function toCard(p: ProductProjection, locale: string): ProductCard {
  const v = p.masterVariant;
  const name = localized(p.name, locale) ?? p.key ?? p.id;
  const image = v.images?.[0];
  return {
    id: p.id,
    name,
    slug: localized(p.slug, locale) ?? p.id,
    image: image ? { url: image.url, alt: image.label ?? name } : undefined,
    price: v.price ? toMoney(v.price.value) : undefined,
    discounted: v.price?.discounted ? toMoney(v.price.discounted.value) : undefined,
  };
}

/**
 * The attributes shoppers choose between on the product page, in display order.
 * Only those that actually differ between a product's variants are shown
 * (most sample products vary by color; a few by size or type).
 */
const VARIANT_OPTIONS = [
  { attribute: "color-label", label: "Color" },
  { attribute: "size", label: "Size" },
  { attribute: "type", label: "Type" },
];

export type ProductImage = { url: string; alt: string };

/** One variant (one SKU): its own images, price, stock and option values. */
export type ProductVariantDetail = {
  id: number;
  sku?: string;
  images: ProductImage[];
  price?: Money;
  discounted?: Money;
  /** From the variant's inventory. Missing = commercetools doesn't track stock for it. */
  stock?: { inStock: boolean; quantity?: number };
  /** Option attribute → display value, e.g. { "color-label": "Sea Green", size: "Queen" }. */
  options: Record<string, string>;
  /** Hex color for the swatch (`color-code` attribute), if any. */
  colorCode?: string;
};

/** Everything the product page shows. */
export type ProductDetail = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  /** SEO fields the merchant can fill in; empty in the sample data, so we fall back. */
  metaTitle?: string;
  metaDescription?: string;
  /** Bullet points from the `productspec` attribute ("- Includes 1 chair"). */
  specs: string[];
  /** What the shopper picks, e.g. [{ attribute: "size", label: "Size" }]; empty for single-variant products. */
  options: { attribute: string; label: string }[];
  /** All variants, the master variant first. */
  variants: ProductVariantDetail[];
};

/**
 * One product for /p/<slug>, or null if there's no published product with that slug.
 *
 * commercetools: the slug is the product's readable, unique-per-language URL key.
 * Product Projections can be filtered with a query predicate on it:
 * `slug(en-US = :slug)`, with the URL value passed as an input variable (`var.slug`).
 * As on /shop: `staged: false` = published data only, and price selection
 * (priceCurrency + priceCountry) picks each variant's one applicable `price`.
 *
 * A product has a master variant plus `variants`. Each variant is one SKU with its
 * own attributes, images, prices and stock (`availability`, from Inventory).
 *
 * Cached for minutes (prices and stock change more often than categories).
 */
export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("products");

  const { CTP_LOCALE, CTP_CURRENCY, CTP_COUNTRY } = env();
  const { body } = await ct()
    .productProjections()
    .get({
      queryArgs: {
        where: `slug(${CTP_LOCALE} = :slug)`,
        "var.slug": slug,
        staged: false,
        limit: 1,
        priceCurrency: CTP_CURRENCY,
        priceCountry: CTP_COUNTRY,
        localeProjection: [CTP_LOCALE],
      },
    })
    .execute();

  const p = body.results[0];
  if (!p) return null;

  const name = localized(p.name, CTP_LOCALE) ?? p.key ?? p.id;
  const all = [p.masterVariant, ...p.variants];
  const attr = (v: ProductVariant, attribute: string) => v.attributes?.find((a) => a.name === attribute)?.value;

  // Offer only the options whose value differs between variants.
  const options = VARIANT_OPTIONS.filter(
    (o) => new Set(all.map((v) => attributeText(attr(v, o.attribute), CTP_LOCALE))).size > 1,
  );

  const imagesOf = (v: ProductVariant): ProductImage[] =>
    (v.images ?? []).map((img, i) => ({ url: img.url, alt: img.label ?? (i === 0 ? name : `${name}, image ${i + 1}`) }));
  const masterImages = imagesOf(p.masterVariant);

  const variants = all.map((v): ProductVariantDetail => {
    const images = imagesOf(v);
    return {
      id: v.id,
      sku: v.sku,
      images: images.length ? images : masterImages, // a variant without images shows the master's
      price: v.price ? toMoney(v.price.value) : undefined,
      discounted: v.price?.discounted ? toMoney(v.price.discounted.value) : undefined,
      stock: v.availability
        ? { inStock: v.availability.isOnStock ?? false, quantity: v.availability.availableQuantity }
        : undefined,
      options: Object.fromEntries(
        options.flatMap((o) => {
          const text = attributeText(attr(v, o.attribute), CTP_LOCALE);
          return text ? [[o.attribute, text]] : [];
        }),
      ),
      colorCode: typeof attr(v, "color-code") === "string" ? attr(v, "color-code") : undefined,
    };
  });

  const specText = attributeText(attr(p.masterVariant, "productspec"), CTP_LOCALE);

  return {
    id: p.id,
    name,
    slug: localized(p.slug, CTP_LOCALE) ?? p.id,
    description: localized(p.description, CTP_LOCALE),
    metaTitle: localized(p.metaTitle, CTP_LOCALE),
    metaDescription: localized(p.metaDescription, CTP_LOCALE),
    specs: (specText ?? "")
      .split("\n")
      .map((line) => line.replace(/^\s*-\s*/, "").trim())
      .filter(Boolean),
    options,
    variants,
  };
}

/**
 * An attribute value as display text. Attribute values come in several shapes,
 * depending on the attribute type defined on the Product Type:
 * text "Tan" · localized text { "en-US": "Tan" } · enum { key, label } · set [ ... ].
 */
function attributeText(value: unknown, locale: string): string | undefined {
  if (value == null) return undefined;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    const parts = value.map((v) => attributeText(v, locale)).filter(Boolean);
    return parts.length ? parts.join(", ") : undefined;
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if ("key" in obj && "label" in obj) return attributeText(obj.label, locale) ?? String(obj.key); // (l)enum
    return localized(obj as Record<string, string>, locale);
  }
  return undefined;
}

/** A localized field ({ "en-US": "Chair" }) in our language, or any language as a fallback. */
function localized(value: Record<string, string> | undefined, locale: string): string | undefined {
  if (!value) return undefined;
  return value[locale] ?? Object.values(value)[0];
}

function toMoney(m: TypedMoney): Money {
  return { centAmount: m.centAmount, currencyCode: m.currencyCode, fractionDigits: m.fractionDigits };
}
