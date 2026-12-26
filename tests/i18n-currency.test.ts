/// <reference types="node" />
import {
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import * as CurrencyHooks from "@/hooks/use-currency";
import { createFormatters } from "@/i18n/format";
import {
  useFormatters,
  useI18n,
  useLocale,
  useLocaleDefinition,
  useSetLocale,
  useT,
} from "@/i18n/hooks";
import { DEFAULT_LOCALE, LOCALES } from "@/i18n/locales";
import type { I18n } from "@/i18n/models/i18n";
import { getCurrentI18n } from "@/i18n/runtime";
import { createTranslator } from "@/i18n/translator";
import { useSettingsStore } from "@/store/settings";
import { createCurrencyConverter } from "@/utils/currency-converter";
import { act } from "@testing-library/react-native";
import { readFileSync } from "fs";
import path from "path";
import { cwd } from "process";
import { renderHookWithCount } from "./utils/render-hook";

const formatEditWithDate = (i18n: I18n, isoDate: string): string =>
  `${i18n.t("common.edit")} (${i18n.formatters.formatCalendarDate(isoDate)})`;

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
    expect(typeof useI18n).toBe("function");
    expect(typeof useT).toBe("function");
    expect(typeof useFormatters).toBe("function");
    expect(typeof getCurrentI18n).toBe("function");

    expect(typeof CurrencyHooks.useDisplayCurrency).toBe("function");
    expect(typeof CurrencyHooks.useFxRates).toBe("function");
    expect(typeof CurrencyHooks.useCurrencyActions).toBe("function");
    expect(typeof CurrencyHooks.useCurrencyConverter).toBe("function");
    expect(typeof CurrencyHooks.useDisplayMoney).toBe("function");
  });

  it("supports imperative getCurrentI18n outside React components", () => {
    const enI18n = getCurrentI18n();
    expect(getCurrentI18n()).toBe(enI18n);
    expect(enI18n.definition).toBe(LOCALES.en);
    expect(enI18n.t("common.edit")).toBe("Edit");
    expect(enI18n.t("counts.instruments", { count: 2 })).toBe("2 instruments");
    expect(enI18n.t("templates.ratePerAnnum", { rate: 12.5 })).toBe(
      "12.5% p.a.",
    );

    useSettingsStore.getState().setLocale("ru");

    const ruI18n = getCurrentI18n();
    expect(getCurrentI18n()).toBe(ruI18n);
    expect(ruI18n.definition).toBe(LOCALES.ru);
    expect(ruI18n.t("common.edit")).toBe("Изменить");
    expect(ruI18n.t("counts.instruments", { count: 2 })).toBe("2 инструмента");
    expect(ruI18n.t("templates.ratePerAnnum", { rate: 12.5 })).toBe(
      "12.5% годовых",
    );
  });

  it("updates all i18n hooks on locale switch without a React Context wrapper", async () => {
    const localeHook = await renderHookWithCount(() => useLocale());
    const defHook = await renderHookWithCount(() => useLocaleDefinition());
    const setLocaleHook = await renderHookWithCount(() => useSetLocale());
    const tHook = await renderHookWithCount(() => useT());
    const fmtHook = await renderHookWithCount(() => useFormatters());
    const i18nHook = await renderHookWithCount(() => useI18n());

    expect(localeHook.getValue()).toBe("en");
    expect(defHook.getValue()).toBe(LOCALES.en);
    expect(tHook.getValue()("common.edit")).toBe("Edit");
    expect(fmtHook.getValue().formatCalendarDate("2027-04-30")).toBe(
      "Apr 30, 2027",
    );
    expect(i18nHook.getValue().locale).toBe("en");
    expect(i18nHook.getValue().definition).toBe(LOCALES.en);

    await act(() => {
      setLocaleHook.getValue()("ru");
    });

    expect(localeHook.getValue()).toBe("ru");
    expect(defHook.getValue()).toBe(LOCALES.ru);
    expect(tHook.getValue()("common.edit")).toBe("Изменить");
    expect(fmtHook.getValue().formatCalendarDate("2027-04-30")).toBe(
      "30 апр. 2027",
    );
    expect(i18nHook.getValue().locale).toBe("ru");
    expect(i18nHook.getValue().definition).toBe(LOCALES.ru);

    await localeHook.unmount();
    await defHook.unmount();
    await setLocaleHook.unmount();
    await tHook.unmount();
    await fmtHook.unmount();
    await i18nHook.unmount();
  });

  it("does not rerender i18n subscribers when displayCurrency or fxRates change", async () => {
    const localeHook = await renderHookWithCount(() => useLocale());
    const defHook = await renderHookWithCount(() => useLocaleDefinition());
    const tHook = await renderHookWithCount(() => useT());
    const fmtHook = await renderHookWithCount(() => useFormatters());
    const i18nHook = await renderHookWithCount(() => useI18n());

    const initialLocale = localeHook.getValue();
    const initialDef = defHook.getValue();
    const initialT = tHook.getValue();
    const initialFmt = fmtHook.getValue();
    const initialI18n = i18nHook.getValue();

    const localeRenders = localeHook.getRenderCount();
    const defRenders = defHook.getRenderCount();
    const tRenders = tHook.getRenderCount();
    const fmtRenders = fmtHook.getRenderCount();
    const i18nRenders = i18nHook.getRenderCount();

    await act(() => {
      useSettingsStore.getState().setDisplayCurrency("USD");
      useSettingsStore.getState().setFxRate("USD", "RUB", 95);
    });

    expect(localeHook.getRenderCount()).toBe(localeRenders);
    expect(defHook.getRenderCount()).toBe(defRenders);
    expect(tHook.getRenderCount()).toBe(tRenders);
    expect(fmtHook.getRenderCount()).toBe(fmtRenders);
    expect(i18nHook.getRenderCount()).toBe(i18nRenders);

    expect(localeHook.getValue()).toBe(initialLocale);
    expect(defHook.getValue()).toBe(initialDef);
    expect(tHook.getValue()).toBe(initialT);
    expect(fmtHook.getValue()).toBe(initialFmt);
    expect(i18nHook.getValue()).toBe(initialI18n);

    await localeHook.unmount();
    await defHook.unmount();
    await tHook.unmount();
    await fmtHook.unmount();
    await i18nHook.unmount();
  });

  it("preserves imperative snapshot consistency across locale changes", () => {
    const before = getCurrentI18n();
    expect(before.locale).toBe("en");
    expect(before.definition).toBe(LOCALES.en);
    expect(formatEditWithDate(before, "2027-04-30")).toBe(
      "Edit (Apr 30, 2027)",
    );

    useSettingsStore.getState().setLocale("ru");

    const after = getCurrentI18n();

    expect(formatEditWithDate(before, "2027-04-30")).toBe(
      "Edit (Apr 30, 2027)",
    );
    expect(after.locale).toBe("ru");
    expect(after.definition).toBe(LOCALES.ru);
    expect(after.t("common.edit")).toBe("Изменить");
    expect(formatEditWithDate(after, "2027-04-30")).toBe(
      "Изменить (30 апр. 2027)",
    );
    expect(getCurrentI18n()).toBe(after);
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
