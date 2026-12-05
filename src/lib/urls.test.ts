import { describe, expect, it } from "vitest";
import { absoluteIziUrl, isAllowedExternalUrl, safeExternalUrl } from "./urls";

describe("external URL allowlist", () => {
  it("accepts izi.market and its subdomains over https", () => {
    expect(isAllowedExternalUrl("https://izi.market/product/42")).toBe(true);
    expect(isAllowedExternalUrl("https://cdn.izi.market/avatar/a.webp")).toBe(true);
    expect(isAllowedExternalUrl("https://www.izi.market/")).toBe(true);
  });

  it("rejects other hosts and insecure schemes", () => {
    expect(isAllowedExternalUrl("https://evil.example/phish")).toBe(false);
    expect(isAllowedExternalUrl("https://izi.market.evil.example/")).toBe(false);
    expect(isAllowedExternalUrl("http://izi.market/")).toBe(false);
    expect(isAllowedExternalUrl("javascript:alert(1)")).toBe(false);
  });

  it("normalizes relative product links", () => {
    expect(absoluteIziUrl("/product/42")).toBe("https://izi.market/product/42");
    expect(safeExternalUrl("/product/42")).toBe("https://izi.market/product/42");
    expect(safeExternalUrl("https://evil.example/")).toBeNull();
  });
});
