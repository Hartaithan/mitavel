import {
  formatCashFlowSignedAmount,
  getCashFlowDisplayName,
  getCashFlowScheduleSummary,
  getCashFlowTargetIssueLabel,
  getCashFlowTargetIssueMap,
  sortCashFlowRulesForDisplay,
} from "@/features/portfolio/utils/cash-flow-display";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type {
  ProjectionInstrument,
  SavingsAccountInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import { createFormatters } from "@/i18n/format";
import { createTranslator } from "@/i18n/translator";

const ANCHOR_DATE = "2026-10-01";
const tEn = createTranslator("en");
const tRu = createTranslator("ru");
const fmtEn = createFormatters("en");
const fmtRu = createFormatters("ru");

const DEPOSIT_REPLENISHABLE: TermDepositInstrument = {
  id: "inst-dep-1",
  kind: "term_deposit",
  name: "Bank A Deposit",
  currency: "RUB",
  balance: 500_000,
  annualRate: 0.16,
  startDate: "2026-01-01",
  balanceAnchorDate: ANCHOR_DATE,
  maturityDate: "2027-01-01",
  payoutSchedule: { kind: "last_day_of_month" },
  interestRouting: { kind: "capitalize" },
  capabilities: {
    replenishable: true,
    partialWithdrawalAllowed: false,
  },
};

const SAVINGS_USD: SavingsAccountInstrument = {
  id: "inst-sav-usd",
  kind: "savings_account",
  name: "USD Savings",
  currency: "USD",
  balance: 5_000,
  annualRate: 0.04,
  startDate: "2026-01-01",
  balanceAnchorDate: ANCHOR_DATE,
  accrualBasis: "daily_balance",
  payoutSchedule: { kind: "first_day_of_month" },
  interestRouting: { kind: "capitalize" },
  capabilities: {
    replenishable: true,
    partialWithdrawalAllowed: true,
  },
};

const MATURED_DEPOSIT: TermDepositInstrument = {
  id: "inst-matured",
  kind: "term_deposit",
  name: "Old Deposit",
  currency: "RUB",
  balance: 100_000,
  annualRate: 0.1,
  startDate: "2025-01-01",
  balanceAnchorDate: "2025-01-01",
  maturityDate: "2026-09-15",
  payoutSchedule: { kind: "at_maturity" },
  interestRouting: { kind: "capitalize" },
  capabilities: {
    replenishable: true,
    partialWithdrawalAllowed: true,
  },
};

const FIXED_DEPOSIT: TermDepositInstrument = {
  id: "inst-fixed",
  kind: "term_deposit",
  name: "Fixed Deposit",
  currency: "RUB",
  balance: 200_000,
  annualRate: 0.17,
  startDate: "2026-01-01",
  balanceAnchorDate: ANCHOR_DATE,
  maturityDate: "2027-01-01",
  payoutSchedule: { kind: "at_maturity" },
  interestRouting: { kind: "capitalize" },
  capabilities: {
    replenishable: false,
    partialWithdrawalAllowed: false,
  },
};

const INSTRUMENTS: readonly ProjectionInstrument[] = [
  DEPOSIT_REPLENISHABLE,
  SAVINGS_USD,
  MATURED_DEPOSIT,
  FIXED_DEPOSIT,
];

describe("cash-flow display helpers", () => {
  it("resolves trimmed rule names and localized unnamed fallbacks", () => {
    const named: CashFlowRule = {
      id: "cf-1",
      name: "  Monthly Top-up  ",
      direction: "contribution",
      targetInstrumentId: "inst-dep-1",
      amount: 25_000,
      schedule: {
        kind: "recurring",
        cadence: "monthly",
        startDate: ANCHOR_DATE,
      },
    };
    const unnamedContrib: CashFlowRule = { ...named, name: "   " };
    const unnamedWithdrawal: CashFlowRule = {
      ...named,
      name: undefined,
      direction: "withdrawal",
    };

    expect(getCashFlowDisplayName(named, tEn)).toBe("Monthly Top-up");
    expect(getCashFlowDisplayName(unnamedContrib, tEn)).toBe("Contribution");
    expect(getCashFlowDisplayName(unnamedWithdrawal, tRu)).toBe("Снятие");
  });

  it("formats schedule summaries for one-off and recurring rules in en and ru", () => {
    expect(
      getCashFlowScheduleSummary(
        { kind: "one_off", date: "2027-01-15" },
        tEn,
        fmtEn.formatCalendarDate,
      ),
    ).toBe("One-off · Jan 15, 2027");

    expect(
      getCashFlowScheduleSummary(
        {
          kind: "recurring",
          cadence: "monthly",
          startDate: "2026-10-01",
          dayOfMonth: 15,
        },
        tEn,
        fmtEn.formatCalendarDate,
      ),
    ).toBe("Monthly (day 15) · from Oct 1, 2026");

    expect(
      getCashFlowScheduleSummary(
        {
          kind: "recurring",
          cadence: "quarterly",
          startDate: "2026-10-01",
          endDate: "2027-10-01",
        },
        tEn,
        fmtEn.formatCalendarDate,
      ),
    ).toBe("Quarterly · Oct 1, 2026 - Oct 1, 2027");

    expect(
      getCashFlowScheduleSummary(
        {
          kind: "recurring",
          cadence: "biweekly",
          startDate: "2026-10-01",
        },
        tRu,
        fmtRu.formatCalendarDate,
      ),
    ).toContain("Раз в 2 нед.");
  });

  it("formats signed amounts in native target currency or plain decimal when target is missing", () => {
    const contrib: CashFlowRule = {
      id: "cf-c",
      direction: "contribution",
      targetInstrumentId: "inst-dep-1",
      amount: 25_000,
      schedule: { kind: "one_off", date: ANCHOR_DATE },
    };
    const withdrawal: CashFlowRule = {
      id: "cf-w",
      direction: "withdrawal",
      targetInstrumentId: "inst-sav-usd",
      amount: 500,
      schedule: { kind: "one_off", date: ANCHOR_DATE },
    };

    expect(
      formatCashFlowSignedAmount(contrib, DEPOSIT_REPLENISHABLE, fmtEn),
    ).toContain("+");
    expect(formatCashFlowSignedAmount(withdrawal, SAVINGS_USD, fmtEn)).toBe(
      "-$500.00",
    );
    expect(formatCashFlowSignedAmount(contrib, undefined, fmtEn)).toBe(
      "+25,000",
    );
  });

  it("detects missing, capability-incompatible, and pre-anchor matured targets", () => {
    const rules: readonly CashFlowRule[] = [
      {
        id: "cf-ok",
        direction: "contribution",
        targetInstrumentId: "inst-dep-1",
        amount: 1000,
        schedule: { kind: "one_off", date: ANCHOR_DATE },
      },
      {
        id: "cf-missing",
        direction: "contribution",
        targetInstrumentId: "inst-gone",
        amount: 1000,
        schedule: { kind: "one_off", date: ANCHOR_DATE },
      },
      {
        id: "cf-no-replenish",
        direction: "contribution",
        targetInstrumentId: "inst-fixed",
        amount: 1000,
        schedule: { kind: "one_off", date: ANCHOR_DATE },
      },
      {
        id: "cf-no-withdraw",
        direction: "withdrawal",
        targetInstrumentId: "inst-dep-1",
        amount: 1000,
        schedule: { kind: "one_off", date: ANCHOR_DATE },
      },
      {
        id: "cf-matured",
        direction: "contribution",
        targetInstrumentId: "inst-matured",
        amount: 1000,
        schedule: { kind: "one_off", date: ANCHOR_DATE },
      },
    ];

    const issues = getCashFlowTargetIssueMap(rules, INSTRUMENTS, ANCHOR_DATE);
    expect(issues.get("cf-ok")).toBeUndefined();
    expect(issues.get("cf-missing")).toBe("missing_target");
    expect(issues.get("cf-no-replenish")).toBe("target_not_replenishable");
    expect(issues.get("cf-no-withdraw")).toBe("withdrawal_not_allowed");
    expect(issues.get("cf-matured")).toBe("target_matured");

    expect(getCashFlowTargetIssueLabel("missing_target", tEn)).toBe(
      "Missing target",
    );
    expect(getCashFlowTargetIssueLabel("target_matured", tRu)).toBe(
      "Счет погашен",
    );
  });

  it("sorts rules deterministically: recurring -> one-off, contribution -> withdrawal, label -> id", () => {
    const rules: readonly CashFlowRule[] = [
      {
        id: "cf-one-w",
        name: "Alpha",
        direction: "withdrawal",
        targetInstrumentId: "inst-sav-usd",
        amount: 100,
        schedule: { kind: "one_off", date: ANCHOR_DATE },
      },
      {
        id: "cf-one-c",
        name: "Beta",
        direction: "contribution",
        targetInstrumentId: "inst-dep-1",
        amount: 100,
        schedule: { kind: "one_off", date: ANCHOR_DATE },
      },
      {
        id: "cf-rec-w",
        name: "Alpha",
        direction: "withdrawal",
        targetInstrumentId: "inst-sav-usd",
        amount: 100,
        schedule: {
          kind: "recurring",
          cadence: "monthly",
          startDate: ANCHOR_DATE,
        },
      },
      {
        id: "cf-rec-c-b",
        name: "Salary",
        direction: "contribution",
        targetInstrumentId: "inst-dep-1",
        amount: 100,
        schedule: {
          kind: "recurring",
          cadence: "monthly",
          startDate: ANCHOR_DATE,
        },
      },
      {
        id: "cf-rec-c-a2",
        name: "bonus",
        direction: "contribution",
        targetInstrumentId: "inst-dep-1",
        amount: 100,
        schedule: {
          kind: "recurring",
          cadence: "monthly",
          startDate: ANCHOR_DATE,
        },
      },
      {
        id: "cf-rec-c-a1",
        name: "Bonus",
        direction: "contribution",
        targetInstrumentId: "inst-dep-1",
        amount: 100,
        schedule: {
          kind: "recurring",
          cadence: "monthly",
          startDate: ANCHOR_DATE,
        },
      },
    ];

    const sorted = sortCashFlowRulesForDisplay(rules, tEn);
    expect(sorted.map((rule) => rule.id)).toEqual([
      "cf-rec-c-a1",
      "cf-rec-c-a2",
      "cf-rec-c-b",
      "cf-rec-w",
      "cf-one-c",
      "cf-one-w",
    ]);
  });
});
