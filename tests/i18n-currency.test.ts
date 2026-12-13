/// <reference types="node" />
import {
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import * as CurrencyHooks from "@/hooks/use-currency";
import { createFormatters } from "@/i18n/format";
import {
  getT,
  t,
  useFormatters,
  useLocale,
  useLocaleDefinition,
  useSetLocale,
  useT,
} from "@/i18n/hooks";
import { DEFAULT_LOCALE, LOCALES } from "@/i18n/locales";
import { createTranslator } from "@/i18n/translator";
import { useSettingsStore } from "@/store/settings";
import { createCurrencyConverter } from "@/utils/currency-converter";
import { readFileSync } from "fs";
import path from "path";
import { cwd } from "process";

describe("useSettingsStore state and slice isolation", () => {
  it("initializes with en, RUB, and 1 USD = 90 RUB", () => {
    const state = useSettingsStore.getState();

    expect(state.locale).toBe(DEFAULT_LOCALE);
    expect(state.displayCurrency).toBe(DEFAULT_DISPLAY_CURRENCY);
    expect(state.fxRates).toEqual(DEFAULT_FX_RATES);
  });

  it("updates locale, displayCurrency, and fxRates independently and resets cleanly", () => {
    const initialCurrency = useSettingsStore.getState().displayCurrency;
    const initialFxRates = useSettingsStore.getState().fxRates;

    useSettingsStore.getState().setLocale("ru");
    expect(useSettingsStore.getState().locale).toBe("ru");
    expect(useSettingsStore.getState().displayCurrency).toBe(initialCurrency);
    expect(useSettingsStore.getState().fxRates).toBe(initialFxRates);

    const previousLocale = useSettingsStore.getState().locale;
    useSettingsStore.getState().setDisplayCurrency("USD");
    useSettingsStore.getState().setFxRate("USD", "RUB", 95);

    expect(useSettingsStore.getState().locale).toBe(previousLocale);
    expect(useSettingsStore.getState().displayCurrency).toBe("USD");
    expect(useSettingsStore.getState().fxRates.rates.RUB).toBe(95);

    expect(() =>
      useSettingsStore.getState().setFxRate("USD", "RUB", 0),
    ).toThrow(RangeError);
    expect(useSettingsStore.getState().fxRates.rates.RUB).toBe(95);

    useSettingsStore.getState().resetFxRates();
    expect(useSettingsStore.getState().fxRates).toEqual(DEFAULT_FX_RATES);
  });

  it("resets store state automatically between tests", () => {
    const state = useSettingsStore.getState();

    expect(state.locale).toBe("en");
    expect(state.displayCurrency).toBe("RUB");
    expect(state.fxRates).toEqual(DEFAULT_FX_RATES);
  });
});

describe("canonical portfolio scenario across currency conversion and i18n formatting", () => {
  it("converts and formats anonymized scenario in en and ru", () => {
    const store = useSettingsStore.getState();
    const converter = createCurrencyConverter(store.fxRates);

    const usdDepositInRub = converter.convert(
      5000,
      "USD",
      store.displayCurrency,
    );
    expect(usdDepositInRub).toBe(450000);

    const enT = createTranslator("en");
    const enFmt = createFormatters("en");

    expect(enT("counts.instruments", { count: 6 })).toBe("6 instruments");
    expect(enFmt.formatCurrency(4500000, "RUB")).toContain("4,500,000.00");

    const posDelta = enFmt.formatCurrency(44446, "RUB", {
      signed: true,
      maximumFractionDigits: 0,
    });
    expect(posDelta.startsWith("+")).toBe(true);
    expect(posDelta).toContain("44,446");
    expect(posDelta).toContain("₽");

    const negDelta = enFmt.formatCurrency(-4889, "RUB", {
      signed: true,
      maximumFractionDigits: 0,
    });
    expect(negDelta).toMatch(/^[-\u2212]/);
    expect(negDelta).toContain("4,889");
    expect(negDelta).toContain("₽");

    expect(enFmt.formatPercent(0.125)).toBe("12.5%");
    expect(enFmt.formatCalendarDate("2027-04-30")).toBe("Apr 30, 2027");

    store.setLocale("ru");
    const ruLocale = useSettingsStore.getState().locale;
    expect(LOCALES[ruLocale].firstDayOfWeek).toBe(1);

    const ruT = createTranslator(ruLocale);
    const ruFmt = createFormatters(ruLocale);

    expect(ruT("counts.instruments", { count: 6 })).toBe("6 инструментов");
    const ruRubFormatted = ruFmt.formatCurrency(usdDepositInRub, "RUB");
    expect(ruRubFormatted).toMatch(/450[\u00A0\u202F ]000,00/);
    expect(ruRubFormatted).toContain("₽");
    expect(ruFmt.formatPercent(0.125)).toMatch(/^12,5[\u00A0\u202F ]?%$/);
    expect(ruFmt.formatCalendarDate("2027-04-30")).toBe("30 апр. 2027");
  });

  it("exports all public i18n and currency hooks", () => {
    expect(typeof useLocale).toBe("function");
    expect(typeof useLocaleDefinition).toBe("function");
    expect(typeof useSetLocale).toBe("function");
    expect(typeof useT).toBe("function");
    expect(typeof useFormatters).toBe("function");
    expect(typeof getT).toBe("function");
    expect(typeof t).toBe("function");

    expect(typeof CurrencyHooks.useDisplayCurrency).toBe("function");
    expect(typeof CurrencyHooks.useFxRates).toBe("function");
    expect(typeof CurrencyHooks.useCurrencyActions).toBe("function");
    expect(typeof CurrencyHooks.useCurrencyConverter).toBe("function");
    expect(typeof CurrencyHooks.useDisplayMoney).toBe("function");
  });

  it("supports imperative t and getT outside React components", () => {
    expect(getT()).toBe(getT());
    expect(t("common.edit")).toBe("Edit");
    expect(t("counts.instruments", { count: 2 })).toBe("2 instruments");
    expect(t("templates.ratePerAnnum", { rate: 12.5 })).toBe("12.5% p.a.");

    useSettingsStore.getState().setLocale("ru");

    expect(getT()).toBe(getT());
    expect(t("common.edit")).toBe("Изменить");
    expect(t("counts.instruments", { count: 2 })).toBe("2 инструмента");
    expect(t("templates.ratePerAnnum", { rate: 12.5 })).toBe("12.5% годовых");
  });
});

describe("pure currency module import boundaries", () => {
  const pureModulePaths = [
    "src/models/currency.ts",
    "src/constants/currencies.ts",
    "src/utils/currency.ts",
    "src/utils/currency-converter.ts",
    "src/utils/fx-rates.ts",
    "src/utils/number.ts",
  ];

  const forbiddenImportPattern =
    /(?:from|import)\s+["'](?:react|react-native|expo[^"']*|zustand[^"']*|zod|dayjs[^"']*|@\/store[^"']*|.*storage[^"']*)["']/;

  it("contains zero React, Expo, Zustand, storage, Zod, or dayjs imports", () => {
    for (const relativePath of pureModulePaths) {
      const source = readFileSync(path.resolve(cwd(), relativePath), "utf8");
      expect(source).not.toMatch(forbiddenImportPattern);
    }
  });
});
