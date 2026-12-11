import { APP_NAV_ITEMS } from "@/features/app-shell/constants/navigation";
import { createTranslator } from "@/i18n/translator";

describe("APP_NAV_ITEMS", () => {
  it("contains exactly four destinations in canonical order", () => {
    expect(APP_NAV_ITEMS).toHaveLength(4);
    expect(APP_NAV_ITEMS.map((item) => item.id)).toEqual([
      "overview",
      "portfolio",
      "maturities",
      "settings",
    ]);
    expect(APP_NAV_ITEMS.map((item) => item.href)).toEqual([
      "/",
      "/portfolio",
      "/maturities",
      "/settings",
    ]);
  });

  it("has unique id, href, labelKey, and icon values", () => {
    expect(new Set(APP_NAV_ITEMS.map((item) => item.id)).size).toBe(4);
    expect(new Set(APP_NAV_ITEMS.map((item) => item.href)).size).toBe(4);
    expect(new Set(APP_NAV_ITEMS.map((item) => item.labelKey)).size).toBe(4);
    expect(new Set(APP_NAV_ITEMS.map((item) => item.icon)).size).toBe(4);
  });

  it("resolves every labelKey to a non-empty string in en and ru", () => {
    const tEn = createTranslator("en");
    const tRu = createTranslator("ru");

    for (const item of APP_NAV_ITEMS) {
      expect(tEn(item.labelKey).trim().length).toBeGreaterThan(0);
      expect(tRu(item.labelKey).trim().length).toBeGreaterThan(0);
    }
  });
});
