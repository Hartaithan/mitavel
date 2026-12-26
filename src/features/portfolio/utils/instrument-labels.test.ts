import {
  buildInstrumentSelectOptions,
  formatAccrualBasisLabel,
  formatInstrumentBadgeLabel,
  formatInstrumentDisplayName,
  formatInstrumentLifecycleLabel,
  formatInstrumentOptionLabel,
  formatInstrumentRoutingLabel,
  formatInstrumentScheduleSummary,
  formatPayoutScheduleLabel,
} from "@/features/portfolio/utils/instrument-labels";
import type {
  InstrumentId,
  ProjectionInstrument,
  SavingsAccountInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import { getI18n } from "@/i18n/i18n";

const enI18n = getI18n("en");
const ruI18n = getI18n("ru");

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

describe("instrument label formatters", () => {
  it("resolves display names for named and unnamed instruments in en and ru", () => {
    const items: readonly ProjectionInstrument[] = [
      NAMED_DEPOSIT,
      UNNAMED_DEPOSIT,
      UNNAMED_SAVINGS,
    ];

    expect(
      items.map((item) => formatInstrumentDisplayName(enI18n, item)),
    ).toEqual([
      "Bank A Deposit",
      "Unnamed Term Deposit",
      "Unnamed Savings Account",
    ]);
    expect(
      items.map((item) => formatInstrumentDisplayName(ruI18n, item)),
    ).toEqual([
      "Bank A Deposit",
      "Вклад без названия",
      "Накопительный счет без названия",
    ]);
  });

  it("formats select option labels and builds labeled select option collections", () => {
    expect(formatInstrumentOptionLabel(enI18n, NAMED_DEPOSIT)).toBe(
      "Bank A Deposit (RUB)",
    );
    expect(formatInstrumentOptionLabel(enI18n, UNNAMED_SAVINGS)).toBe(
      "Unnamed Savings Account (USD)",
    );
    expect(formatInstrumentOptionLabel(ruI18n, UNNAMED_SAVINGS)).toBe(
      "Накопительный счет без названия (USD)",
    );

    const enOptions = buildInstrumentSelectOptions(enI18n, [
      NAMED_DEPOSIT,
      UNNAMED_SAVINGS,
    ]);
    expect(enOptions.items).toEqual([
      {
        kind: "label",
        value: NAMED_DEPOSIT.id,
        label: "Bank A Deposit (RUB)",
      },
      {
        kind: "label",
        value: UNNAMED_SAVINGS.id,
        label: "Unnamed Savings Account (USD)",
      },
    ]);
    expect(enOptions.getSelected(NAMED_DEPOSIT.id)).toEqual({
      kind: "label",
      value: NAMED_DEPOSIT.id,
      label: "Bank A Deposit (RUB)",
    });

    const ruOptions = buildInstrumentSelectOptions(ruI18n, [UNNAMED_SAVINGS]);
    expect(ruOptions.items).toEqual([
      {
        kind: "label",
        value: UNNAMED_SAVINGS.id,
        label: "Накопительный счет без названия (USD)",
      },
    ]);
  });

  it("formats badge labels across lifecycle statuses and instrument kinds", () => {
    expect(formatInstrumentBadgeLabel(enI18n, NAMED_DEPOSIT, "active")).toBe(
      "Term Deposit",
    );
    expect(formatInstrumentBadgeLabel(enI18n, UNNAMED_SAVINGS, "active")).toBe(
      "Savings",
    );
    expect(formatInstrumentBadgeLabel(enI18n, NAMED_DEPOSIT, "planned")).toBe(
      "Planned",
    );
    expect(formatInstrumentBadgeLabel(enI18n, NAMED_DEPOSIT, "matured")).toBe(
      "Matured",
    );

    expect(formatInstrumentBadgeLabel(ruI18n, NAMED_DEPOSIT, "active")).toBe(
      "Вклад",
    );
    expect(formatInstrumentBadgeLabel(ruI18n, UNNAMED_SAVINGS, "active")).toBe(
      "Накопительный",
    );
    expect(formatInstrumentBadgeLabel(ruI18n, NAMED_DEPOSIT, "planned")).toBe(
      "Плановый",
    );
    expect(formatInstrumentBadgeLabel(ruI18n, NAMED_DEPOSIT, "matured")).toBe(
      "Погашен",
    );
  });

  it("formats lifecycle labels using locale-specific calendar dates", () => {
    expect(
      formatInstrumentLifecycleLabel(enI18n, NAMED_DEPOSIT, "planned"),
    ).toBe(
      enI18n.t("portfolio.card.lifecycle.starts", {
        date: enI18n.formatters.formatCalendarDate(NAMED_DEPOSIT.startDate),
      }),
    );
    expect(
      formatInstrumentLifecycleLabel(enI18n, UNNAMED_SAVINGS, "active"),
    ).toBe("Perpetual");
    expect(
      formatInstrumentLifecycleLabel(enI18n, NAMED_DEPOSIT, "active"),
    ).toBe(
      enI18n.t("portfolio.card.lifecycle.matures", {
        date: enI18n.formatters.formatCalendarDate(NAMED_DEPOSIT.maturityDate),
      }),
    );
    expect(
      formatInstrumentLifecycleLabel(enI18n, NAMED_DEPOSIT, "matured"),
    ).toBe(
      enI18n.t("portfolio.card.lifecycle.matured", {
        date: enI18n.formatters.formatCalendarDate(NAMED_DEPOSIT.maturityDate),
      }),
    );

    expect(
      formatInstrumentLifecycleLabel(ruI18n, UNNAMED_SAVINGS, "active"),
    ).toBe("Бессрочный");
    expect(
      formatInstrumentLifecycleLabel(ruI18n, NAMED_DEPOSIT, "active"),
    ).toBe(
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

    expect(
      formatInstrumentRoutingLabel(enI18n, NAMED_DEPOSIT, INSTRUMENTS_BY_ID),
    ).toBe("Capitalizes");
    expect(
      formatInstrumentRoutingLabel(enI18n, UNNAMED_DEPOSIT, INSTRUMENTS_BY_ID),
    ).toBe("Withdraws to idle cash");
    expect(
      formatInstrumentRoutingLabel(enI18n, UNNAMED_SAVINGS, INSTRUMENTS_BY_ID),
    ).toBe("Transfers to Bank A Deposit");
    expect(
      formatInstrumentRoutingLabel(
        enI18n,
        transferToUnnamed,
        INSTRUMENTS_BY_ID,
      ),
    ).toBe("Transfers to Unnamed Savings Account");
    expect(
      formatInstrumentRoutingLabel(
        enI18n,
        MIN_BALANCE_SAVINGS,
        INSTRUMENTS_BY_ID,
      ),
    ).toBe("Transfers to missing target");

    expect(
      formatInstrumentRoutingLabel(ruI18n, NAMED_DEPOSIT, INSTRUMENTS_BY_ID),
    ).toBe("Капитализация");
    expect(
      formatInstrumentRoutingLabel(
        ruI18n,
        transferToUnnamed,
        INSTRUMENTS_BY_ID,
      ),
    ).toBe("Перевод на Накопительный счет без названия");
    expect(
      formatInstrumentRoutingLabel(
        ruI18n,
        MIN_BALANCE_SAVINGS,
        INSTRUMENTS_BY_ID,
      ),
    ).toBe("Перевод на удаленный счет");
  });

  it("formats payout schedules, accrual bases, and combined schedule summaries", () => {
    expect(
      formatPayoutScheduleLabel(enI18n, { kind: "first_day_of_month" }),
    ).toBe("1st of month");
    expect(
      formatPayoutScheduleLabel(enI18n, { kind: "last_day_of_month" }),
    ).toBe("Last day of month");
    expect(
      formatPayoutScheduleLabel(enI18n, { kind: "day_of_month", day: 15 }),
    ).toBe("Day 15 of month");
    expect(formatPayoutScheduleLabel(enI18n, { kind: "at_maturity" })).toBe(
      "At maturity",
    );

    expect(formatAccrualBasisLabel(enI18n, "daily_balance")).toBe(
      "Daily balance",
    );
    expect(formatAccrualBasisLabel(enI18n, "min_monthly_balance")).toBe(
      "Min monthly balance",
    );

    expect(formatInstrumentScheduleSummary(enI18n, NAMED_DEPOSIT)).toBe(
      "Day 15 of month",
    );
    expect(formatInstrumentScheduleSummary(enI18n, UNNAMED_SAVINGS)).toBe(
      "1st of month (Daily balance)",
    );
    expect(formatInstrumentScheduleSummary(enI18n, MIN_BALANCE_SAVINGS)).toBe(
      "Last day of month (Min monthly balance)",
    );

    expect(formatInstrumentScheduleSummary(ruI18n, UNNAMED_DEPOSIT)).toBe(
      "В конце срока",
    );
    expect(formatInstrumentScheduleSummary(ruI18n, UNNAMED_SAVINGS)).toBe(
      "1-го числа месяца (Ежедневный остаток)",
    );
    expect(formatInstrumentScheduleSummary(ruI18n, MIN_BALANCE_SAVINGS)).toBe(
      "Последний день месяца (Мин. остаток за месяц)",
    );
  });
});
