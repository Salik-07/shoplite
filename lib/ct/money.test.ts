import { describe, expect, it } from "vitest";
import { formatMoney } from "./money";

const usd = (centAmount: number) => ({ centAmount, currencyCode: "USD", fractionDigits: 2 });

describe("formatMoney", () => {
  it("divides centAmount by 10^fractionDigits", () => {
    expect(formatMoney(usd(1999))).toBe("$19.99");
  });

  it("formats zero and whole amounts with 2 decimals", () => {
    expect(formatMoney(usd(0))).toBe("$0.00");
    expect(formatMoney(usd(5000))).toBe("$50.00");
  });

  it("adds thousands separators", () => {
    expect(formatMoney(usd(123456789))).toBe("$1,234,567.89");
  });

  it("formats negative amounts (e.g. a discount line)", () => {
    expect(formatMoney(usd(-500))).toBe("-$5.00");
  });

  it("respects currencies with 0 fraction digits", () => {
    expect(formatMoney({ centAmount: 1500, currencyCode: "JPY", fractionDigits: 0 })).toBe("¥1,500");
  });

  it("uses the given locale", () => {
    const eur = formatMoney({ centAmount: 1999, currencyCode: "EUR", fractionDigits: 2 }, "de-DE");
    expect(eur.replace(/\s/g, " ")).toBe("19,99 €");
  });
});
