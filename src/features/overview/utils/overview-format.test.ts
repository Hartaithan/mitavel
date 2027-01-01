import type {
  MaturityEventRow,
  PortfolioSummaryPerCurrencyRate,
} from "@/database/models/repository";
import type { ProjectionChartPoint } from "@/features/overview/models/overview";
import {
  formatActiveFxContext,
  formatCompactChartAmount,
  formatForecastRangeSubtitle,
  formatFxRatePrecision,
  formatHorizonLabel,
  formatMonthKeyLabel,
  formatPerCurrencyRatesInline,
  formatPointComparisonText,
  formatPointEventSummary,
  formatScrubberValueText,
  normalizeDisplayedZero,
  resolveSignedToneClass,
} from "@/features/overview/utils/overview-format";
import { getI18n } from "@/i18n/i18n";
import type { CurrencyCode } from "@/models/currency";

const en = getI18n("en");
const ru = getI18n("ru");

const makeEvent = (
  overrides: Partial<MaturityEventRow> = {},
): MaturityEventRow => ({
  id: 1,
  date: "2027-02-15",
  monthIndex: 4,
  instrumentId: "dep-1",
  instrumentName: "Alpha Deposit",
  currency: "RUB",
  actionKind: "withdraw",
  principalNative: 500_000,
  principalDisplay: 500_000,
  monthlyIncomeDeltaNative: -6000,
  monthlyIncomeDeltaDisplay: -6000,
  targetInstrumentId: null,
  ...overrides,
});

const makePoint = (
  overrides: Partial<ProjectionChartPoint> = {},
): ProjectionChartPoint => ({
  index: 1,
  monthIndex: 1,
  monthKey: "2026-11",
  primaryValue: 1_250_000,
  comparisonValue: 1_000_000,
  earnedInterest: 250_000,
  pulse: 0.32,
  pulseKind: "none",
  maturityEvents: [],
  ...overrides,
});

describe("formatMonthKeyLabel and formatForecastRangeSubtitle", () => {
  it("formats forecast range subtitle in en and ru", () => {
    expect(formatMonthKeyLabel(en, "2028-03")).toBe(
      en.formatters.formatCalendarDate("2028-03-01", "monthYear"),
    );

    const enRange = formatForecastRangeSubtitle(en, "2026-10-01", "2028-03");
    expect(enRange).toBe("Forecast · Oct 2026 - Mar 2028");

    const ruStart = ru.formatters.formatCalendarDate("2026-10-01", "monthYear");
    const ruEnd = ru.formatters.formatCalendarDate("2028-03-01", "monthYear");
    expect(formatForecastRangeSubtitle(ru, "2026-10-01", "2028-03")).toBe(
      `Прогноз · ${ruStart} - ${ruEnd}`,
    );
  });
});

describe("formatHorizonLabel", () => {
  it("formats preset and custom horizons in en and ru", () => {
    expect(formatHorizonLabel(en, 12)).toBe("1Y");
    expect(formatHorizonLabel(en, 18)).toBe("18M");
    expect(formatHorizonLabel(en, 36)).toBe("3Y");
    expect(formatHorizonLabel(en, 60)).toBe("5Y");
    expect(formatHorizonLabel(en, 24)).toBe("24M");

    expect(formatHorizonLabel(ru, 12)).toBe("1Г");
    expect(formatHorizonLabel(ru, 18)).toBe("18М");
    expect(formatHorizonLabel(ru, 36)).toBe("3Г");
    expect(formatHorizonLabel(ru, 60)).toBe("5Л");
    expect(formatHorizonLabel(ru, 24)).toBe("24М");
  });
});

describe("formatCompactChartAmount", () => {
  it("delegates compact number formatting with precision and sign", () => {
    expect(formatCompactChartAmount(en, 1_250_000, 1, true)).toBe(
      en.formatters.formatNumber(1_250_000, {
        notation: "compact",
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
        signed: true,
      }),
    );
    expect(formatCompactChartAmount(ru, 4_830_000, 1, false)).toBe(
      ru.formatters.formatNumber(4_830_000, {
        notation: "compact",
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
        signed: false,
      }),
    );
  });
});

describe("formatPerCurrencyRatesInline", () => {
  it("returns empty string for empty rates and joins formatted currency rates", () => {
    expect(formatPerCurrencyRatesInline(en, [])).toBe("");

    const rates: readonly PortfolioSummaryPerCurrencyRate[] = [
      {
        currency: "RUB",
        weightedRate: 0.165,
        totalBalanceNative: 1_000_000,
        activeCapitalShare: 0.7,
      },
      {
        currency: "USD",
        weightedRate: 0.045,
        totalBalanceNative: 5_000,
        activeCapitalShare: 0.3,
      },
    ];

    expect(formatPerCurrencyRatesInline(en, rates)).toBe(
      "RUB 16.5% · USD 4.5%",
    );
    expect(formatPerCurrencyRatesInline(ru, rates)).toBe(
      "RUB 16,5% · USD 4,5%",
    );
  });
});

describe("formatFxRatePrecision and formatActiveFxContext", () => {
  const getRate = (from: CurrencyCode, to: CurrencyCode): number => {
    if (from === to) return 1;
    if (from === "USD" && to === "RUB") return 90;
    return 1 / 90;
  };

  const multiCurrencyRates: readonly PortfolioSummaryPerCurrencyRate[] = [
    {
      currency: "RUB",
      weightedRate: 0.16,
      totalBalanceNative: 900_000,
      activeCapitalShare: 0.6,
    },
    {
      currency: "USD",
      weightedRate: 0.05,
      totalBalanceNative: 6_000,
      activeCapitalShare: 0.4,
    },
  ];

  it("uses 4-decimal precision for rates below 1 and up to 2 decimals otherwise", () => {
    expect(formatFxRatePrecision(en, 90)).toBe("90");
    expect(formatFxRatePrecision(en, 90.5)).toBe("90.5");
    expect(formatFxRatePrecision(en, 1 / 90)).toBe("0.0111");
    expect(formatFxRatePrecision(ru, 1 / 90)).toBe("0,0111");
  });

  it("formats active foreign FX pairs and returns null when only display currency is active", () => {
    expect(formatActiveFxContext(en, multiCurrencyRates, "RUB", getRate)).toBe(
      "1 USD = 90 RUB",
    );
    expect(formatActiveFxContext(en, multiCurrencyRates, "USD", getRate)).toBe(
      "1 RUB = 0.0111 USD",
    );
    expect(formatActiveFxContext(ru, multiCurrencyRates, "USD", getRate)).toBe(
      "1 RUB = 0,0111 USD",
    );

    expect(
      formatActiveFxContext(en, [multiCurrencyRates[0]], "RUB", getRate),
    ).toBeNull();
    expect(formatActiveFxContext(en, [], "RUB", getRate)).toBeNull();
  });
});

describe("formatPointEventSummary", () => {
  it("formats anchor and regular accrual states in en and ru", () => {
    const anchor = makePoint({ index: 0, monthIndex: 0 });
    expect(formatPointEventSummary(en, anchor)).toBe("Starting portfolio");
    expect(formatPointEventSummary(ru, anchor)).toBe("Стартовый портфель");

    const regular = makePoint({ monthIndex: 2, maturityEvents: [] });
    expect(formatPointEventSummary(en, regular)).toBe("Regular accrual");
    expect(formatPointEventSummary(ru, regular)).toBe("Плановое начисление");
  });

  it("formats withdraw, withdraw_fallback, rollover, transfer, and multi-event summaries", () => {
    const withdraw = makePoint({
      maturityEvents: [makeEvent({ actionKind: "withdraw" })],
    });
    expect(formatPointEventSummary(en, withdraw)).toBe(
      "Alpha Deposit matures to idle",
    );
    expect(formatPointEventSummary(ru, withdraw)).toBe(
      "Alpha Deposit переходит в свободные",
    );

    const fallback = makePoint({
      maturityEvents: [makeEvent({ actionKind: "withdraw_fallback" })],
    });
    expect(formatPointEventSummary(en, fallback)).toBe(
      "Alpha Deposit matures to idle",
    );

    const rollover = makePoint({
      maturityEvents: [makeEvent({ actionKind: "rollover" })],
    });
    expect(formatPointEventSummary(en, rollover)).toBe(
      "Alpha Deposit rolls over",
    );
    expect(formatPointEventSummary(ru, rollover)).toBe(
      "Alpha Deposit пролонгируется",
    );

    const transfer = makePoint({
      maturityEvents: [makeEvent({ actionKind: "transfer" })],
    });
    expect(formatPointEventSummary(en, transfer)).toBe(
      "Alpha Deposit transfers at maturity",
    );
    expect(formatPointEventSummary(ru, transfer)).toBe(
      "Alpha Deposit переводится при погашении",
    );

    const multi = makePoint({
      maturityEvents: [
        makeEvent({ id: 1, actionKind: "rollover", instrumentName: "Alpha" }),
        makeEvent({ id: 2, actionKind: "withdraw", instrumentName: "Beta" }),
      ],
    });
    expect(formatPointEventSummary(en, multi)).toBe("Alpha rolls over +1 more");
    expect(formatPointEventSummary(ru, multi)).toBe(
      "Alpha пролонгируется + еще 1",
    );
  });
});

describe("formatPointComparisonText", () => {
  it("formats invested comparison in capital mode and opposite basis in monthly mode", () => {
    const point = makePoint({ comparisonValue: 50_000 });
    const expectedAmountEn = formatCompactChartAmount(en, 50_000, 1);
    const expectedAmountRu = formatCompactChartAmount(ru, 50_000, 1);

    expect(formatPointComparisonText(en, point, "capital", "accrued")).toBe(
      `Invested ${expectedAmountEn}`,
    );
    expect(formatPointComparisonText(ru, point, "capital", "accrued")).toBe(
      `Вложено ${expectedAmountRu}`,
    );

    expect(formatPointComparisonText(en, point, "monthly", "accrued")).toBe(
      `Paid ${expectedAmountEn}`,
    );
    expect(formatPointComparisonText(en, point, "monthly", "paid")).toBe(
      `Accrued ${expectedAmountEn}`,
    );

    expect(formatPointComparisonText(ru, point, "monthly", "accrued")).toBe(
      `Выплачено ${expectedAmountRu}`,
    );
    expect(formatPointComparisonText(ru, point, "monthly", "paid")).toBe(
      `Начислено ${expectedAmountRu}`,
    );
  });
});

describe("formatScrubberValueText", () => {
  it("combines formatted month label and 0-decimal currency readout", () => {
    const point = makePoint({ monthKey: "2027-06", primaryValue: 1_250_000 });
    const enDate = formatMonthKeyLabel(en, "2027-06");
    const enVal = en.formatters.formatCurrency(1_250_000, "USD", {
      maximumFractionDigits: 0,
    });
    expect(formatScrubberValueText(en, point, "USD")).toBe(
      `${enDate}, ${enVal}`,
    );

    const ruDate = formatMonthKeyLabel(ru, "2027-06");
    const ruVal = ru.formatters.formatCurrency(1_250_000, "RUB", {
      maximumFractionDigits: 0,
    });
    expect(formatScrubberValueText(ru, point, "RUB")).toBe(
      `${ruDate}, ${ruVal}`,
    );
  });

  it("normalizes near-zero negative primaryValue to unsigned zero", () => {
    const nearZero = makePoint({ monthKey: "2027-06", primaryValue: -0.2 });
    const enDate = formatMonthKeyLabel(en, "2027-06");
    const enZero = en.formatters.formatCurrency(0, "USD", {
      maximumFractionDigits: 0,
    });
    expect(formatScrubberValueText(en, nearZero, "USD")).toBe(
      `${enDate}, ${enZero}`,
    );
  });
});

describe("normalizeDisplayedZero and resolveSignedToneClass", () => {
  it("normalizes values strictly inside the threshold to unsigned 0", () => {
    expect(Object.is(normalizeDisplayedZero(-0.49), 0)).toBe(true);
    expect(Object.is(normalizeDisplayedZero(-0), 0)).toBe(true);
    expect(Object.is(normalizeDisplayedZero(0.49), 0)).toBe(true);
    expect(normalizeDisplayedZero(0.5)).toBe(0.5);
    expect(normalizeDisplayedZero(-0.5)).toBe(-0.5);
    expect(normalizeDisplayedZero(0.05, 0.1)).toBe(0);
    expect(normalizeDisplayedZero(0.1, 0.1)).toBe(0.1);
  });

  it("maps positive, negative, and zero values to tone classes", () => {
    expect(resolveSignedToneClass(10, "text-muted-foreground")).toBe(
      "text-positive",
    );
    expect(resolveSignedToneClass(-10, "text-muted-foreground")).toBe(
      "text-negative",
    );
    expect(resolveSignedToneClass(0, "text-muted-foreground")).toBe(
      "text-muted-foreground",
    );
    expect(resolveSignedToneClass(0, "text-foreground-secondary")).toBe(
      "text-foreground-secondary",
    );
  });
});
