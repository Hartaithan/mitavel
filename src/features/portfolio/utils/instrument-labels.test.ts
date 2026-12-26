import { createInstrumentLabels } from "@/features/portfolio/utils/instrument-labels";
import type {
  InstrumentId,
  ProjectionInstrument,
  SavingsAccountInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import { getI18n } from "@/i18n/i18n";

const enI18n = getI18n("en");
const ruI18n = getI18n("ru");
const labelsEn = createInstrumentLabels(enI18n);
const labelsRu = createInstrumentLabels(ruI18n);

const NAMED_DEPOSIT: TermDepositInstrument = {
  id: "inst-dep-1",
  kind: "term_deposit",
  name: "  Bank A Deposit  ",
  currency: "RUB",
  balance: 500_000,
  annualRate: 0.16,
  startDate: "2026-01-15",
  balanceAnchorDate: "2026-10-01",
  maturityDate: "2027-01-15",
  payoutSchedule: { kind: "day_of_month", day: 15 },
  interestRouting: { kind: "capitalize" },
  capabilities: {
    replenishable: true,
    partialWithdrawalAllowed: false,
  },
};

const UNNAMED_DEPOSIT: TermDepositInstrument = {
  ...NAMED_DEPOSIT,
  id: "inst-dep-unnamed",
  name: "   ",
  payoutSchedule: { kind: "at_maturity" },
  interestRouting: { kind: "withdraw" },
};

const UNNAMED_SAVINGS: SavingsAccountInstrument = {
  id: "inst-sav-unnamed",
  kind: "savings_account",
  name: undefined,
  currency: "USD",
  balance: 10_000,
  annualRate: 0.045,
  startDate: "2026-02-01",
  balanceAnchorDate: "2026-10-01",
  accrualBasis: "daily_balance",
  payoutSchedule: { kind: "first_day_of_month" },
  interestRouting: {
    kind: "transfer",
    targetInstrumentId: NAMED_DEPOSIT.id,
  },
  capabilities: {
    replenishable: true,
    partialWithdrawalAllowed: true,
  },
};

const MIN_BALANCE_SAVINGS: SavingsAccountInstrument = {
  ...UNNAMED_SAVINGS,
  id: "inst-sav-min",
  name: "Reserve",
  accrualBasis: "min_monthly_balance",
  payoutSchedule: { kind: "last_day_of_month" },
  interestRouting: {
    kind: "transfer",
    targetInstrumentId: "inst-missing",
  },
};

const INSTRUMENTS_BY_ID: ReadonlyMap<InstrumentId, ProjectionInstrument> =
  new Map<InstrumentId, ProjectionInstrument>([
    [NAMED_DEPOSIT.id, NAMED_DEPOSIT],
    [UNNAMED_DEPOSIT.id, UNNAMED_DEPOSIT],
    [UNNAMED_SAVINGS.id, UNNAMED_SAVINGS],
    [MIN_BALANCE_SAVINGS.id, MIN_BALANCE_SAVINGS],
  ]);

describe("instrument labels factory", () => {
  it("resolves display names directly and when passed as a map callback", () => {
    const items: readonly ProjectionInstrument[] = [
      NAMED_DEPOSIT,
      UNNAMED_DEPOSIT,
      UNNAMED_SAVINGS,
    ];

    expect(items.map(labelsEn.displayName)).toEqual([
      "Bank A Deposit",
      "Unnamed Term Deposit",
      "Unnamed Savings Account",
    ]);
    expect(items.map(labelsRu.displayName)).toEqual([
      "Bank A Deposit",
      "Вклад без названия",
      "Накопительный счет без названия",
    ]);
  });

  it("formats select option labels with localized display name and currency", () => {
    expect(labelsEn.optionLabel(NAMED_DEPOSIT)).toBe("Bank A Deposit (RUB)");
    expect(labelsEn.optionLabel(UNNAMED_SAVINGS)).toBe(
      "Unnamed Savings Account (USD)",
    );
    expect(labelsRu.optionLabel(UNNAMED_SAVINGS)).toBe(
      "Накопительный счет без названия (USD)",
    );
  });

  it("formats badge labels across lifecycle statuses and instrument kinds", () => {
    expect(labelsEn.badgeLabel(NAMED_DEPOSIT, "active")).toBe("Term Deposit");
    expect(labelsEn.badgeLabel(UNNAMED_SAVINGS, "active")).toBe("Savings");
    expect(labelsEn.badgeLabel(NAMED_DEPOSIT, "planned")).toBe("Planned");
    expect(labelsEn.badgeLabel(NAMED_DEPOSIT, "matured")).toBe("Matured");

    expect(labelsRu.badgeLabel(NAMED_DEPOSIT, "active")).toBe("Вклад");
    expect(labelsRu.badgeLabel(UNNAMED_SAVINGS, "active")).toBe(
      "Накопительный",
    );
    expect(labelsRu.badgeLabel(NAMED_DEPOSIT, "planned")).toBe("Плановый");
    expect(labelsRu.badgeLabel(NAMED_DEPOSIT, "matured")).toBe("Погашен");
  });

  it("formats lifecycle labels using locale-specific calendar dates", () => {
    expect(labelsEn.lifecycleLabel(NAMED_DEPOSIT, "planned")).toBe(
      enI18n.t("portfolio.card.lifecycle.starts", {
        date: enI18n.formatters.formatCalendarDate(NAMED_DEPOSIT.startDate),
      }),
    );
    expect(labelsEn.lifecycleLabel(UNNAMED_SAVINGS, "active")).toBe(
      "Perpetual",
    );
    expect(labelsEn.lifecycleLabel(NAMED_DEPOSIT, "active")).toBe(
      enI18n.t("portfolio.card.lifecycle.matures", {
        date: enI18n.formatters.formatCalendarDate(NAMED_DEPOSIT.maturityDate),
      }),
    );
    expect(labelsEn.lifecycleLabel(NAMED_DEPOSIT, "matured")).toBe(
      enI18n.t("portfolio.card.lifecycle.matured", {
        date: enI18n.formatters.formatCalendarDate(NAMED_DEPOSIT.maturityDate),
      }),
    );

    expect(labelsRu.lifecycleLabel(UNNAMED_SAVINGS, "active")).toBe(
      "Бессрочный",
    );
    expect(labelsRu.lifecycleLabel(NAMED_DEPOSIT, "active")).toBe(
      ruI18n.t("portfolio.card.lifecycle.matures", {
        date: ruI18n.formatters.formatCalendarDate(NAMED_DEPOSIT.maturityDate),
      }),
    );
  });

  it("formats routing labels for capitalize, withdraw, transfer, and missing target", () => {
    const transferToUnnamed: TermDepositInstrument = {
      ...NAMED_DEPOSIT,
      interestRouting: {
        kind: "transfer",
        targetInstrumentId: UNNAMED_SAVINGS.id,
      },
    };

    expect(labelsEn.routingLabel(NAMED_DEPOSIT, INSTRUMENTS_BY_ID)).toBe(
      "Capitalizes",
    );
    expect(labelsEn.routingLabel(UNNAMED_DEPOSIT, INSTRUMENTS_BY_ID)).toBe(
      "Withdraws to idle cash",
    );
    expect(labelsEn.routingLabel(UNNAMED_SAVINGS, INSTRUMENTS_BY_ID)).toBe(
      "Transfers to Bank A Deposit",
    );
    expect(labelsEn.routingLabel(transferToUnnamed, INSTRUMENTS_BY_ID)).toBe(
      "Transfers to Unnamed Savings Account",
    );
    expect(labelsEn.routingLabel(MIN_BALANCE_SAVINGS, INSTRUMENTS_BY_ID)).toBe(
      "Transfers to missing target",
    );

    expect(labelsRu.routingLabel(NAMED_DEPOSIT, INSTRUMENTS_BY_ID)).toBe(
      "Капитализация",
    );
    expect(labelsRu.routingLabel(transferToUnnamed, INSTRUMENTS_BY_ID)).toBe(
      "Перевод на Накопительный счет без названия",
    );
    expect(labelsRu.routingLabel(MIN_BALANCE_SAVINGS, INSTRUMENTS_BY_ID)).toBe(
      "Перевод на удаленный счет",
    );
  });

  it("formats payout schedules, accrual bases, and combined schedule summaries", () => {
    expect(labelsEn.payoutScheduleLabel({ kind: "first_day_of_month" })).toBe(
      "1st of month",
    );
    expect(labelsEn.payoutScheduleLabel({ kind: "last_day_of_month" })).toBe(
      "Last day of month",
    );
    expect(
      labelsEn.payoutScheduleLabel({ kind: "day_of_month", day: 15 }),
    ).toBe("Day 15 of month");
    expect(labelsEn.payoutScheduleLabel({ kind: "at_maturity" })).toBe(
      "At maturity",
    );

    expect(labelsEn.accrualBasisLabel("daily_balance")).toBe("Daily balance");
    expect(labelsEn.accrualBasisLabel("min_monthly_balance")).toBe(
      "Min monthly balance",
    );

    expect(labelsEn.scheduleSummary(NAMED_DEPOSIT)).toBe("Day 15 of month");
    expect(labelsEn.scheduleSummary(UNNAMED_SAVINGS)).toBe(
      "1st of month (Daily balance)",
    );
    expect(labelsEn.scheduleSummary(MIN_BALANCE_SAVINGS)).toBe(
      "Last day of month (Min monthly balance)",
    );

    expect(labelsRu.scheduleSummary(UNNAMED_DEPOSIT)).toBe("В конце срока");
    expect(labelsRu.scheduleSummary(UNNAMED_SAVINGS)).toBe(
      "1-го числа месяца (Ежедневный остаток)",
    );
    expect(labelsRu.scheduleSummary(MIN_BALANCE_SAVINGS)).toBe(
      "Последний день месяца (Мин. остаток за месяц)",
    );
  });
});
