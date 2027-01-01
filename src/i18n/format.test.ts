import {
  compareLocalizedText,
  createFormatters,
  formatCalendarDate,
  formatCurrency,
  formatCurrencyParts,
  formatNumber,
  formatPercent,
} from "@/i18n/format";

describe("formatCurrency", () => {
  it("formats RUB and USD in en and ru with locale-appropriate grouping, decimal, and symbol", () => {
    const enRub = formatCurrency(1000000, "RUB", "en");
    expect(enRub).toContain("1,000,000.00");
    expect(enRub).toContain("₽");

    const enUsd = formatCurrency(5000, "USD", "en");
    expect(enUsd).toContain("5,000.00");
    expect(enUsd).toContain("$");

    const ruRub = formatCurrency(1000000, "RUB", "ru");
    expect(ruRub).toMatch(/1[\u00A0\u202F ]000[\u00A0\u202F ]000,00/);
    expect(ruRub).toContain("₽");

    const ruUsd = formatCurrency(5000, "USD", "ru");
    expect(ruUsd).toMatch(/5[\u00A0\u202F ]000,00/);
    expect(ruUsd).toContain("$");
  });

  it("supports currencyDisplay code and fraction digit overrides", () => {
    const codeRub = formatCurrency(1000000, "RUB", "en", {
      currencyDisplay: "code",
      maximumFractionDigits: 0,
    });
    expect(codeRub).toContain("1,000,000");
    expect(codeRub).toContain("RUB");
  });

  it("formats signed deltas for positive, negative, and zero values", () => {
    const posEn = formatCurrency(44446, "RUB", "en", {
      signed: true,
      maximumFractionDigits: 0,
    });
    expect(posEn.startsWith("+")).toBe(true);
    expect(posEn).toContain("44,446");

    const negRu = formatCurrency(-4889, "RUB", "ru", {
      signed: true,
      maximumFractionDigits: 0,
    });
    expect(negRu).toMatch(/^[-\u2212]/);
    expect(negRu).toMatch(/4[\u00A0\u202F ]889/);

    const zeroSigned = formatCurrency(0, "RUB", "en", { signed: true });
    expect(zeroSigned).not.toMatch(/^[+\-\u2212]/);
  });

  it("normalizes -0 and values rounding to zero to unsigned 0", () => {
    const negZero = formatCurrency(-0, "RUB", "en");
    expect(negZero).not.toMatch(/[-\u2212]/);
    expect(negZero).toContain("0.00");

    const tinyNeg = formatCurrency(-0.001, "USD", "ru");
    expect(tinyNeg).not.toMatch(/[-\u2212]/);
    expect(tinyNeg).toContain("0,00");
  });

  it("formats compact currencies in en and ru with 0 default minimumFractionDigits and -0 normalization", () => {
    const enCompactRub = formatCurrency(4500000, "RUB", "en", {
      notation: "compact",
    });
    expect(enCompactRub).toContain("4.5M");
    expect(enCompactRub).not.toContain("4.50M");
    expect(enCompactRub).toContain("₽");

    const enCompactK = formatCurrency(44446, "USD", "en", {
      notation: "compact",
      maximumFractionDigits: 1,
    });
    expect(enCompactK).toContain("44.4K");
    expect(enCompactK).toContain("$");

    const ruCompactRub = formatCurrency(4500000, "RUB", "ru", {
      notation: "compact",
    });
    expect(ruCompactRub).toMatch(/4,5[\u00A0\u202F ]млн/);
    expect(ruCompactRub).not.toContain("4,50");
    expect(ruCompactRub).toContain("₽");

    const negZeroCompact = formatCurrency(-0, "RUB", "en", {
      notation: "compact",
    });
    expect(negZeroCompact).not.toMatch(/[-\u2212]/);
    expect(negZeroCompact).toContain("0");
    expect(negZeroCompact).not.toContain("0.00");
  });
});

describe("formatCurrencyParts", () => {
  it("extracts structured parts for Hero KPI rendering without regex parsing", () => {
    const partsEn = formatCurrencyParts(4500000.25, "RUB", "en");
    expect(partsEn.integerPart).toBe("4,500,000");
    expect(partsEn.decimalPart).toBe(".25");
    expect(partsEn.compactPart).toBe("");
    expect(partsEn.currencyPart).toBe("₽");
    expect(partsEn.signPart).toBe("");
    expect(partsEn.formatted).toBe(
      partsEn.parts.map((part) => part.value).join(""),
    );

    const partsSigned = formatCurrencyParts(-4889.5, "USD", "ru", {
      signed: true,
    });
    expect(partsSigned.signPart).toMatch(/^[-\u2212]$/);
    expect(partsSigned.integerPart).toMatch(/^4[\u00A0\u202F ]889$/);
    expect(partsSigned.decimalPart).toBe(",50");
    expect(partsSigned.compactPart).toBe("");
    expect(partsSigned.currencyPart).toBe("$");
  });

  it("exposes compactPart for compact currency formatting in en and ru", () => {
    const enParts = formatCurrencyParts(4500000, "RUB", "en", {
      notation: "compact",
    });
    expect(enParts.integerPart).toBe("4");
    expect(enParts.decimalPart).toBe(".5");
    expect(enParts.compactPart).toBe("M");
    expect(enParts.currencyPart).toBe("₽");
    expect(enParts.formatted).toBe(
      enParts.parts.map((part) => part.value).join(""),
    );

    const ruParts = formatCurrencyParts(4500000, "RUB", "ru", {
      notation: "compact",
    });
    expect(ruParts.integerPart).toBe("4");
    expect(ruParts.decimalPart).toBe(",5");
    expect(ruParts.compactPart).toContain("млн");
    expect(ruParts.currencyPart).toBe("₽");
    expect(ruParts.formatted).toBe(
      ruParts.parts.map((part) => part.value).join(""),
    );
  });
});

describe("formatNumber and formatPercent", () => {
  it("formats decimal numbers and decimal-ratio percentages in en and ru", () => {
    expect(formatNumber(12345.678, "en")).toBe("12,345.68");
    expect(formatNumber(12345.678, "ru")).toMatch(/^12[\u00A0\u202F ]345,68$/);
    expect(formatNumber(-0.001, "en")).toBe("0");

    expect(formatPercent(0.125, "en")).toBe("12.5%");
    expect(formatPercent(0.125, "ru")).toMatch(/^12,5[\u00A0\u202F ]?%$/);
    expect(formatPercent(-0.00001, "en")).toBe("0%");
    expect(formatPercent(-0.000049, "en")).toBe("0%");
    expect(formatPercent(-0.00005, "en")).toMatch(/^[-\u2212]0\.01%$/);
    expect(formatPercent(0.113, "en", { signed: true })).toBe("+11.3%");
  });

  it("formats compact numbers in en and ru while preserving -0 normalization and small values", () => {
    expect(formatNumber(4500000, "en", { notation: "compact" })).toBe("4.5M");
    expect(formatNumber(44446, "en", { notation: "compact" })).toBe("44.45K");
    expect(formatNumber(4500000, "ru", { notation: "compact" })).toMatch(
      /^4,5[\u00A0\u202F ]млн$/,
    );
    expect(formatNumber(-0, "en", { notation: "compact" })).toBe("0");
    expect(
      formatNumber(0.4, "en", {
        notation: "compact",
        maximumFractionDigits: 1,
      }),
    ).toBe("0.4");
    expect(
      formatNumber(4500000, "en", { notation: "compact", signed: true }),
    ).toBe("+4.5M");
  });
});

describe("formatCalendarDate", () => {
  it("formats valid ISO calendar dates in en and ru presets without timezone drift", () => {
    expect(formatCalendarDate("2027-04-30", "en", "medium")).toBe(
      "Apr 30, 2027",
    );
    expect(formatCalendarDate("2027-04-30", "ru", "medium")).toBe(
      "30 апр. 2027",
    );
    expect(formatCalendarDate("2027-04-30", "en", "monthYear")).toBe(
      "Apr 2027",
    );
    expect(formatCalendarDate("2027-04-30", "ru", "monthYear")).toBe(
      "апр. 2027",
    );
    expect(formatCalendarDate("2027-04-30", "en", "numeric")).toBe(
      "04/30/2027",
    );
    expect(formatCalendarDate("2027-04-30", "ru", "numeric")).toBe(
      "30.04.2027",
    );
    expect(formatCalendarDate("2028-02-29", "en", "medium")).toBe(
      "Feb 29, 2028",
    );
  });

  it("throws RangeError for malformed or impossible Gregorian calendar dates", () => {
    const invalidDates = [
      "2026-02-30",
      "2026-02-29",
      "2026-04-31",
      "2027-4-30",
      "2026-13-01",
      "2026-01-01T00:00:00Z",
      "not-a-date",
      "",
    ];

    for (const date of invalidDates) {
      expect(() => formatCalendarDate(date, "en")).toThrow(RangeError);
    }
  });
});

describe("createFormatters", () => {
  it("binds locale once for all numeric and date formatters", () => {
    const ruFormatters = createFormatters("ru");

    expect(ruFormatters.formatCalendarDate("2027-04-30")).toBe("30 апр. 2027");
    expect(ruFormatters.formatPercent(0.125)).toMatch(
      /^12,5[\u00A0\u202F ]?%$/,
    );
    expect(ruFormatters.formatCurrency(5000, "USD")).toContain("$");
    expect(ruFormatters.formatCurrencyParts(5000, "USD").currencyPart).toBe(
      "$",
    );
    expect(ruFormatters.formatNumber(1234.5)).toMatch(
      /^1[\u00A0\u202F ]234,5$/,
    );
    expect(ruFormatters.compareText("Альфа", "Alpha")).toBeLessThan(0);
    expect(createFormatters("en").compareText("Alpha", "Альфа")).toBeLessThan(
      0,
    );
  });
});

describe("compareLocalizedText", () => {
  it("orders mixed Latin and Cyrillic text according to the active locale", () => {
    expect(compareLocalizedText("Alpha", "Альфа", "en")).toBeLessThan(0);
    expect(compareLocalizedText("Alpha", "Альфа")).toBeLessThan(0);
    expect(compareLocalizedText("Альфа", "Alpha", "ru")).toBeLessThan(0);
  });

  it("treats text differing only in case as equal", () => {
    expect(compareLocalizedText("Bonus", "bonus", "en")).toBe(0);
    expect(compareLocalizedText("Депозит", "депозит", "ru")).toBe(0);
    expect(createFormatters("en").compareText("Bonus", "bonus")).toBe(0);
  });

  it("reuses cached Intl.Collator instances per locale", () => {
    const OriginalCollator = Intl.Collator;
    const collatorSpy = jest
      .spyOn(Intl, "Collator")
      .mockImplementation(
        (
          locales?: Intl.LocalesArgument,
          options?: Intl.CollatorOptions,
        ): Intl.Collator => new OriginalCollator(locales, options),
      );

    try {
      jest.isolateModules(() => {
        const { compareLocalizedText: compareIsolated } =
          jest.requireActual<typeof import("@/i18n/format")>("@/i18n/format");

        expect(compareIsolated("Alpha", "Beta", "en")).toBeLessThan(0);
        expect(compareIsolated("Bonus", "bonus", "en")).toBe(0);
        expect(collatorSpy).toHaveBeenCalledTimes(1);

        expect(compareIsolated("Альфа", "Alpha", "ru")).toBeLessThan(0);
        expect(collatorSpy).toHaveBeenCalledTimes(2);
      });
    } finally {
      collatorSpy.mockRestore();
    }
  });

  it("falls back to locale-lowercased localeCompare when Intl.Collator is unavailable", () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(
      Intl,
      "Collator",
    );
    Object.defineProperty(Intl, "Collator", {
      value: undefined,
      configurable: true,
      writable: true,
    });

    try {
      expect(compareLocalizedText("Bonus", "bonus", "en")).toBe(0);
      expect(compareLocalizedText("Депозит", "депозит", "ru")).toBe(0);
      expect(compareLocalizedText("Alpha", "Beta", "en")).toBeLessThan(0);
      expect(compareLocalizedText("Альфа", "Бета", "ru")).toBeLessThan(0);
      expect(compareLocalizedText("Alpha", "Альфа", "en")).toBeLessThan(0);
      expect(compareLocalizedText("Альфа", "Alpha", "ru")).toBeLessThan(0);
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(Intl, "Collator", originalDescriptor);
      }
    }
  });
});

describe("Intl.NumberFormat cache reuse", () => {
  it("reuses the cached Intl.NumberFormat instance for repeated identical locale and options", () => {
    const OriginalNumberFormat = Intl.NumberFormat;
    const numberFormatSpy = jest
      .spyOn(Intl, "NumberFormat")
      .mockImplementation(
        (
          locales?: Intl.LocalesArgument,
          options?: Intl.NumberFormatOptions,
        ): Intl.NumberFormat => new OriginalNumberFormat(locales, options),
      );

    try {
      formatCurrency(1000, "USD", "en", {
        currencyDisplay: "name",
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
      });
      formatCurrency(2500, "USD", "en", {
        currencyDisplay: "name",
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
      });

      expect(numberFormatSpy).toHaveBeenCalledTimes(1);

      formatCurrency(2500, "USD", "en", {
        currencyDisplay: "name",
        minimumFractionDigits: 3,
        maximumFractionDigits: 4,
      });

      expect(numberFormatSpy).toHaveBeenCalledTimes(2);

      formatNumber(4500000, "en", {
        notation: "compact",
        maximumFractionDigits: 3,
      });
      formatNumber(1200000, "en", {
        notation: "compact",
        maximumFractionDigits: 3,
      });

      expect(numberFormatSpy).toHaveBeenCalledTimes(3);
    } finally {
      numberFormatSpy.mockRestore();
    }
  });
});
