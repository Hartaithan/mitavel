describe("native Intl.NumberFormat polyfill", () => {
  it("installs FormatJS CLDR NumberFormat when the host engine lacks compact or RUB narrowSymbol support", () => {
    const originalNumberFormat = Intl.NumberFormat;
    const originalPluralRules = Intl.PluralRules;

    const HermesLikeNumberFormat = ((
      locales?: Intl.LocalesArgument,
      options?: Intl.NumberFormatOptions,
    ): Intl.NumberFormat => {
      const sanitized: Intl.NumberFormatOptions = { ...options };
      delete sanitized.notation;

      const localeTag = Array.isArray(locales)
        ? (locales[0] ?? "")
        : String(locales ?? "");
      const isEnRubNarrow =
        localeTag.startsWith("en") &&
        sanitized.style === "currency" &&
        sanitized.currency === "RUB" &&
        sanitized.currencyDisplay === "narrowSymbol";

      return new originalNumberFormat(locales, {
        ...sanitized,
        currencyDisplay: isEnRubNarrow ? "code" : sanitized.currencyDisplay,
      });
    }) as unknown as typeof Intl.NumberFormat;
    HermesLikeNumberFormat.supportedLocalesOf =
      originalNumberFormat.supportedLocalesOf;

    Object.defineProperty(Intl, "NumberFormat", {
      value: HermesLikeNumberFormat,
      configurable: true,
      writable: true,
    });

    try {
      jest.isolateModules(() => {
        jest.requireActual<typeof import("@/i18n/polyfill")>("@/i18n/polyfill");
        const { formatCurrency, formatCurrencyParts, formatNumber } =
          jest.requireActual<typeof import("@/i18n/format")>("@/i18n/format");

        expect(
          formatNumber(4_830_193, "en", {
            notation: "compact",
            maximumFractionDigits: 1,
          }),
        ).toBe("4.8M");
        expect(
          formatNumber(4_830_193, "ru", {
            notation: "compact",
            maximumFractionDigits: 1,
          }),
        ).toMatch(/^4,8[\u00A0\u202F ]млн$/);

        expect(
          formatCurrency(4_830_193, "RUB", "en", {
            maximumFractionDigits: 0,
          }),
        ).toBe("₽4,830,193");

        expect(
          formatCurrency(4_830_193, "RUB", "en", {
            notation: "compact",
            maximumFractionDigits: 1,
          }),
        ).toBe("₽4.8M");

        const ruCompactParts = formatCurrencyParts(4_830_193, "RUB", "ru", {
          notation: "compact",
          maximumFractionDigits: 1,
        });
        expect(ruCompactParts.compactPart).toContain("млн");
        expect(ruCompactParts.currencyPart).toBe("₽");
      });
    } finally {
      Object.defineProperty(Intl, "NumberFormat", {
        value: originalNumberFormat,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(Intl, "PluralRules", {
        value: originalPluralRules,
        configurable: true,
        writable: true,
      });
    }
  });
});
