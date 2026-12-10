import type { TypedMoney } from "@commercetools/platform-sdk";

/** Just the fields needed to show an amount (plain, serializable). */
export type Money = Pick<TypedMoney, "centAmount" | "currencyCode" | "fractionDigits">;

/**
 * commercetools stores money as an integer `centAmount` in the currency's
 * smallest unit, plus `fractionDigits` (2 for USD/EUR, 0 for JPY).
 * So the real value is centAmount / 10^fractionDigits: 1999 USD → $19.99.
 *
 * Pure function (no server-only import), so pages and client components can use it.
 */
export function formatMoney(money: Money, locale = "en-US"): string {
  const value = money.centAmount / 10 ** money.fractionDigits;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: money.currencyCode,
    minimumFractionDigits: money.fractionDigits,
    maximumFractionDigits: money.fractionDigits,
  }).format(value);
}
