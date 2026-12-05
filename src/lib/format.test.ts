import { describe, expect, it } from "vitest";
import {
  fmtMoney,
  fmtNumber,
  parseMoneyToMinor,
  plural,
  shortId,
} from "./format";

describe("money formatting", () => {
  it("formats minor units as rubles", () => {
    const text = fmtMoney({ amount_minor: 123450, currency: "RUB" });
    expect(text).toContain("234");
    expect(text).toContain("50");
  });

  it("parses user input with spaces and comma", () => {
    expect(parseMoneyToMinor("1 234,50 ₽")).toBe(123450);
    expect(parseMoneyToMinor("0")).toBe(0);
    expect(parseMoneyToMinor("-1")).toBeNull();
    expect(parseMoneyToMinor("abc")).toBeNull();
  });
});

describe("number formatting", () => {
  it("returns a dash for missing values", () => {
    expect(fmtNumber(null)).toBe("—");
    expect(fmtNumber(Number.NaN)).toBe("—");
  });

  it("uses Russian plural forms", () => {
    expect(plural(1, "товар", "товара", "товаров")).toBe("товар");
    expect(plural(2, "товар", "товара", "товаров")).toBe("товара");
    expect(plural(5, "товар", "товара", "товаров")).toBe("товаров");
    expect(plural(11, "товар", "товара", "товаров")).toBe("товаров");
    expect(plural(21, "товар", "товара", "товаров")).toBe("товар");
  });

  it("shortens long ids", () => {
    expect(shortId("abcdef123456", 6)).toBe("abcdef…");
    expect(shortId("abc", 6)).toBe("abc");
  });
});
