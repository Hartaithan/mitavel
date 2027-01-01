/// <reference types="node" />
import { getI18n } from "@/i18n/i18n";
import { LOCALES } from "@/i18n/locales";
import type { I18n } from "@/i18n/models/i18n";
import type { StaticTranslationKey } from "@/i18n/models/translation";
import { useSettingsStore } from "@/store/settings";
import { readdirSync, readFileSync } from "fs";
import path from "path";
import { cwd } from "process";

interface SummaryLabels {
  readonly editLabel: string;
  readonly formattedDate: string;
  readonly countLabel: string;
}

const formatSummaryLabels = (
  i18n: I18n,
  isoDate: string,
  count: number,
): SummaryLabels => ({
  editLabel: i18n.t("common.edit"),
  formattedDate: i18n.formatters.formatCalendarDate(isoDate),
  countLabel: i18n.t("counts.instruments", { count }),
});

describe("getI18n bundle caching", () => {
  it("caches I18n bundles across en -> ru -> en round-trips with distinct locale-specific members", () => {
    const enFirst = getI18n("en");
    const ru = getI18n("ru");
    const enSecond = getI18n("en");

    expect(enSecond).toBe(enFirst);
    expect(ru).not.toBe(enFirst);
    expect(enFirst.locale).toBe("en");
    expect(ru.locale).toBe("ru");
    expect(enFirst.definition).toBe(LOCALES.en);
    expect(ru.definition).toBe(LOCALES.ru);
    expect(ru.t).not.toBe(enFirst.t);
    expect(ru.formatters).not.toBe(enFirst.formatters);

    expect(enFirst.t("common.edit")).toBe("Edit");
    expect(ru.t("common.edit")).toBe("Изменить");
    expect(enFirst.formatters.formatCalendarDate("2027-04-30")).toBe(
      "Apr 30, 2027",
    );
    expect(ru.formatters.formatCalendarDate("2027-04-30")).toBe("30 апр. 2027");
    expect(enFirst.formatters.compareText("Alpha", "Альфа")).toBeLessThan(0);
    expect(ru.formatters.compareText("Альфа", "Alpha")).toBeLessThan(0);
  });
});

describe("isolated multi-locale helper evaluation", () => {
  it("evaluates pure (i18n, ...) helpers independently per locale without mutating or reading useSettingsStore", () => {
    useSettingsStore.getState().setLocale("ru");
    const getStateSpy = jest.spyOn(useSettingsStore, "getState");

    try {
      const enLabels = formatSummaryLabels(getI18n("en"), "2027-04-30", 2);
      const ruLabels = formatSummaryLabels(getI18n("ru"), "2027-04-30", 2);

      expect(getStateSpy).not.toHaveBeenCalled();

      expect(enLabels.editLabel).toBe("Edit");
      expect(enLabels.formattedDate).toBe("Apr 30, 2027");
      expect(enLabels.countLabel).toBe("2 instruments");

      expect(ruLabels.editLabel).toBe("Изменить");
      expect(ruLabels.formattedDate).toBe("30 апр. 2027");
      expect(ruLabels.countLabel).toBe("2 инструмента");
    } finally {
      getStateSpy.mockRestore();
    }

    expect(useSettingsStore.getState().locale).toBe("ru");
  });
});

describe("Translator static key overload", () => {
  it("resolves StaticTranslationKey variables directly without casts", () => {
    const en = getI18n("en");
    const ru = getI18n("ru");
    const saveKey: StaticTranslationKey = "common.save";
    const usdKey: StaticTranslationKey = "currencies.USD";
    const horizonKey: StaticTranslationKey = "overview.chart.horizons.12";

    expect(en.t(saveKey)).toBe("Save");
    expect(ru.t(saveKey)).toBe("Сохранить");
    expect(en.t(usdKey)).toBe(en.t("currencies.USD"));
    expect(ru.t(usdKey)).toBe(ru.t("currencies.USD"));
    expect(en.t(horizonKey)).toBe("1Y");
    expect(ru.t(horizonKey)).toBe("1Г");

    const checkInvalidCalls = (bundle: I18n): void => {
      // @ts-expect-error parameterized key requires params
      bundle.t("counts.instruments");
      // @ts-expect-error static key rejects extra params
      bundle.t("common.save", { count: 1 });
    };
    expect(typeof checkInvalidCalls).toBe("function");
  });
});

describe("i18n module import boundaries", () => {
  const importPrefix =
    "(?:\\bfrom\\s+|\\bimport\\s+|\\bimport\\s*\\(\\s*|\\brequire\\s*\\(\\s*)";
  const quote = "[\"'`]";

  const pureForbiddenPattern = new RegExp(
    `${importPrefix}${quote}(?:react|react-native|expo[^"'\`]*|zustand[^"'\`]*|[^"'\`]*storage[^"'\`]*|@/store[^"'\`]*|@/i18n/runtime|@/i18n/hooks|\\.{1,2}/runtime|\\.{1,2}/hooks)${quote}`,
  );
  const runtimeForbiddenPattern = new RegExp(
    `${importPrefix}${quote}(?:react|react-native|@/i18n/hooks|\\.{1,2}/hooks)${quote}`,
  );

  const i18nDir = path.resolve(cwd(), "src/i18n");
  const modelsDir = path.resolve(i18nDir, "models");
  const localesDir = path.resolve(i18nDir, "locales");

  const listTsFiles = (dir: string, exclude?: readonly string[]): string[] =>
    readdirSync(dir, { withFileTypes: true })
      .filter(
        (entry) =>
          entry.isFile() &&
          entry.name.endsWith(".ts") &&
          !entry.name.endsWith(".test.ts") &&
          !(exclude?.includes(entry.name) ?? false),
      )
      .map((entry) => path.resolve(dir, entry.name));

  it("keeps pure src/i18n modules, models, and locales free of forbidden imports", () => {
    const pureFiles = [
      ...listTsFiles(i18nDir, ["runtime.ts", "hooks.ts"]),
      ...listTsFiles(modelsDir),
      ...listTsFiles(localesDir),
    ];

    expect(pureFiles.length).toBeGreaterThan(0);
    for (const filePath of pureFiles) {
      const source = readFileSync(filePath, "utf8");
      expect(source).not.toMatch(pureForbiddenPattern);
    }
  });

  it("keeps src/i18n/runtime.ts free of React and hooks imports", () => {
    const source = readFileSync(path.resolve(i18nDir, "runtime.ts"), "utf8");
    expect(source).not.toMatch(runtimeForbiddenPattern);
  });
});
