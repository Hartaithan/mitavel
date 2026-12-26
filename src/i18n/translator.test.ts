import { CURRENCY_CODES } from "@/constants/currencies";
import {
  DEFAULT_LOCALE,
  DICTIONARIES,
  isSupportedLocale,
  LOCALES,
  resolveLocale,
} from "@/i18n/locales";
import { en } from "@/i18n/locales/en";
import { ru } from "@/i18n/locales/ru";
import type { TranslationMessage, Translator } from "@/i18n/models/translation";
import {
  createTranslator,
  selectPluralForm,
  translateMessage,
} from "@/i18n/translator";

const collectLeafEntries = (
  node: Record<string, unknown>,
  prefix = "",
): [string, unknown][] => {
  const entries: [string, unknown][] = [];

  for (const [key, value] of Object.entries(node)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "object" && value !== null && !("other" in value)) {
      entries.push(
        ...collectLeafEntries(value as Record<string, unknown>, path),
      );
    } else {
      entries.push([path, value]);
    }
  }

  return entries;
};

const extractPlaceholders = (template: string): string[] =>
  Array.from(template.matchAll(/\{\{(\w+)\}\}/g), (match) => match[1]).sort();

describe("locale registry and resolveLocale", () => {
  it("exposes en (default, Sunday start) and ru (Monday start)", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(LOCALES.en.tag).toBe("en-US");
    expect(LOCALES.en.firstDayOfWeek).toBe(0);
    expect(LOCALES.ru.tag).toBe("ru-RU");
    expect(LOCALES.ru.firstDayOfWeek).toBe(1);
  });

  it("normalizes supported regional tags and falls back to en", () => {
    expect(isSupportedLocale("en")).toBe(true);
    expect(isSupportedLocale("ru")).toBe(true);
    expect(isSupportedLocale("de")).toBe(false);

    expect(resolveLocale("en")).toBe("en");
    expect(resolveLocale("en-US")).toBe("en");
    expect(resolveLocale("en-GB")).toBe("en");
    expect(resolveLocale("EN_us")).toBe("en");
    expect(resolveLocale("ru")).toBe("ru");
    expect(resolveLocale("ru-RU")).toBe("ru");
    expect(resolveLocale("RU_ru")).toBe("ru");

    expect(resolveLocale("de")).toBe("en");
    expect(resolveLocale("fr-FR")).toBe("en");
    expect(resolveLocale("")).toBe("en");
    expect(resolveLocale(null)).toBe("en");
    expect(resolveLocale(undefined)).toBe("en");
  });
});

describe("dictionary structural and placeholder parity", () => {
  it("keeps identical keys, entry kinds, placeholders, and currency coverage across en and ru", () => {
    const enLeaves = collectLeafEntries(
      en as unknown as Record<string, unknown>,
    );
    const ruLeaves = new Map(
      collectLeafEntries(ru as unknown as Record<string, unknown>),
    );

    expect(ruLeaves.size).toBe(enLeaves.length);

    for (const [path, enValue] of enLeaves) {
      expect(ruLeaves.has(path)).toBe(true);
      const ruValue = ruLeaves.get(path);

      if (typeof enValue === "string") {
        expect(typeof ruValue).toBe("string");
        expect(extractPlaceholders(ruValue as string)).toEqual(
          extractPlaceholders(enValue),
        );
      } else {
        expect(typeof ruValue).toBe("object");
        expect(ruValue).not.toBeNull();
        expect("other" in (ruValue as Record<string, unknown>)).toBe(true);

        const expectedPlaceholders = extractPlaceholders(
          (enValue as { other: string }).other,
        );
        for (const form of Object.values(enValue as Record<string, unknown>)) {
          if (typeof form === "string") {
            expect(extractPlaceholders(form)).toEqual(expectedPlaceholders);
          }
        }
        for (const form of Object.values(ruValue as Record<string, unknown>)) {
          if (typeof form === "string") {
            expect(extractPlaceholders(form)).toEqual(expectedPlaceholders);
          }
        }
      }
    }

    for (const code of CURRENCY_CODES) {
      expect(DICTIONARIES.en.currencies[code]).toBeTruthy();
      expect(DICTIONARIES.ru.currencies[code]).toBeTruthy();
    }
  });
});

describe("createTranslator interpolation and CLDR pluralization", () => {
  it("interpolates template parameters verbatim without grouping integer identifiers", () => {
    const tEn = createTranslator("en");
    const tRu = createTranslator("ru");

    expect(tEn("templates.forecastRange", { range: "2027" })).toBe(
      "Forecast · 2027",
    );
    expect(tRu("templates.forecastRange", { range: "2027" })).toBe(
      "Прогноз · 2027",
    );
    expect(tEn("templates.ratePerAnnum", { rate: 12.5 })).toBe("12.5% p.a.");
    expect(tRu("templates.ratePerAnnum", { rate: "12,5" })).toBe(
      "12,5% годовых",
    );
  });

  it("selects English and Russian CLDR plural categories across edge counts", () => {
    const tEn = createTranslator("en");
    const tRu = createTranslator("ru");

    const enExpected: [number, string][] = [
      [0, "0 instruments"],
      [1, "1 instrument"],
      [2, "2 instruments"],
      [4, "4 instruments"],
      [5, "5 instruments"],
      [11, "11 instruments"],
      [21, "21 instruments"],
      [22, "22 instruments"],
      [25, "25 instruments"],
      [101, "101 instruments"],
    ];

    for (const [count, expected] of enExpected) {
      expect(tEn("counts.instruments", { count })).toBe(expected);
    }

    const ruExpected: [number, string][] = [
      [0, "0 инструментов"],
      [1, "1 инструмент"],
      [2, "2 инструмента"],
      [4, "4 инструмента"],
      [5, "5 инструментов"],
      [11, "11 инструментов"],
      [21, "21 инструмент"],
      [22, "22 инструмента"],
      [25, "25 инструментов"],
      [101, "101 инструмент"],
    ];

    for (const [count, expected] of ruExpected) {
      expect(tRu("counts.instruments", { count })).toBe(expected);
    }

    expect(tRu("counts.months", { count: 18 })).toBe("18 месяцев");
    expect(tRu("counts.days", { count: 2 })).toBe("2 дня");
    expect(tRu("counts.maturities", { count: 1 })).toBe("1 погашение");
    expect(tRu("counts.months", { count: 1.5 })).toBe("1.5 месяца");
    expect(tRu("counts.days", { count: 2.5 })).toBe("2.5 дня");
  });

  it("falls back to other when a specific plural category is omitted", () => {
    const partialForms = {
      one: "{{count}} item",
      other: "{{count}} items",
    };

    expect(selectPluralForm(partialForms, 2, "ru-RU")).toBe("{{count}} items");
  });

  it("selects English and Russian plural categories when Intl.PluralRules is unavailable", () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(
      Intl,
      "PluralRules",
    );
    Object.defineProperty(Intl, "PluralRules", {
      value: undefined,
      configurable: true,
      writable: true,
    });

    try {
      const tEn = createTranslator("en");
      const tRu = createTranslator("ru");

      const enExpected: [number, string][] = [
        [0, "0 instruments"],
        [1, "1 instrument"],
        [-1, "-1 instrument"],
        [1.5, "1.5 instruments"],
        [2, "2 instruments"],
        [21, "21 instruments"],
      ];
      for (const [count, expected] of enExpected) {
        expect(tEn("counts.instruments", { count })).toBe(expected);
      }

      const ruExpected: [number, string][] = [
        [0, "0 инструментов"],
        [1, "1 инструмент"],
        [-1, "-1 инструмент"],
        [2, "2 инструмента"],
        [4, "4 инструмента"],
        [5, "5 инструментов"],
        [11, "11 инструментов"],
        [12, "12 инструментов"],
        [14, "14 инструментов"],
        [21, "21 инструмент"],
        [22, "22 инструмента"],
        [25, "25 инструментов"],
        [101, "101 инструмент"],
        [111, "111 инструментов"],
      ];
      for (const [count, expected] of ruExpected) {
        expect(tRu("counts.instruments", { count })).toBe(expected);
      }

      expect(tRu("counts.months", { count: 1.5 })).toBe("1.5 месяца");
      expect(tRu("counts.days", { count: 2.5 })).toBe("2.5 дня");
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(Intl, "PluralRules", originalDescriptor);
      }
    }
  });

  it("throws RangeError for missing or prototype translation keys at runtime", () => {
    const tEn = createTranslator("en");
    const callUnsafe = tEn as (key: string) => string;

    expect(() => callUnsafe("nav.nonexistent")).toThrow(RangeError);
    expect(() => callUnsafe("nav.toString")).toThrow(RangeError);
  });

  it("throws RangeError when a plural key receives missing or non-finite count", () => {
    const tEn = createTranslator("en");
    const callUnsafe = tEn as (
      key: string,
      params?: Record<string, unknown>,
    ) => string;

    expect(() => callUnsafe("counts.instruments")).toThrow(RangeError);
    expect(() =>
      callUnsafe("counts.instruments", { count: Number.NaN }),
    ).toThrow(RangeError);
    expect(() =>
      callUnsafe("counts.instruments", { count: Number.POSITIVE_INFINITY }),
    ).toThrow(RangeError);
  });
});

describe("translateMessage", () => {
  it("translates parameterless, parameterized, and plural messages", () => {
    const tEn = createTranslator("en");
    const tRu = createTranslator("ru");

    const staticMessage: TranslationMessage = { key: "common.save" };
    const parameterizedMessage: TranslationMessage = {
      key: "templates.ratePerAnnum",
      params: { rate: 12.5 },
    };
    const pluralMessage: TranslationMessage = {
      key: "counts.instruments",
      params: { count: 2 },
    };

    expect(translateMessage(tEn, staticMessage)).toBe("Save");
    expect(translateMessage(tRu, staticMessage)).toBe("Сохранить");
    expect(translateMessage(tEn, parameterizedMessage)).toBe("12.5% p.a.");
    expect(translateMessage(tRu, parameterizedMessage)).toBe("12.5% годовых");
    expect(translateMessage(tEn, pluralMessage)).toBe("2 instruments");
    expect(translateMessage(tRu, pluralMessage)).toBe("2 инструмента");
  });

  it("transforms selected params via formatParam while leaving unchanged params untouched", () => {
    const tEn = createTranslator("en");
    const params = { currency: "USD", rate: 12.5 } as const;
    const message: TranslationMessage = {
      key: "portfolio.summary.perCurrencyRate",
      params,
    };

    const transformed = translateMessage(tEn, message, (key, value) =>
      key === "rate" && typeof value === "number" ? value.toFixed(2) : value,
    );
    expect(transformed).toBe("USD 12.50%");
    expect(params).toEqual({ currency: "USD", rate: 12.5 });

    const unchanged = translateMessage(tEn, message, (_key, value) => value);
    expect(unchanged).toBe("USD 12.5%");

    let forwardedParams: unknown;
    const spyTranslator = ((_key: string, nextParams?: unknown): string => {
      forwardedParams = nextParams;
      return "ok";
    }) as Translator;

    translateMessage(spyTranslator, message, (_key, value) => value);
    expect(forwardedParams).toBe(params);
  });
});
