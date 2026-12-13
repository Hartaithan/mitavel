import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type { PortfolioProjectionInput } from "@/features/projection-engine/models/portfolio-projection";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
import { createSavingsAccount, createTermDeposit } from "./instruments";

export const CANONICAL_ANCHOR_DATE: CalendarDate = "2026-10-01";
export const CANONICAL_HORIZON_MONTHS = 18;
export const CANONICAL_DISPLAY_CURRENCY: CurrencyCode = "RUB";
export const CANONICAL_FX_RATES: FxRateTable = {
  baseCurrency: "USD",
  rates: {
    USD: 1,
    RUB: 90,
  },
};

// build canonical 18-month multi-currency reference portfolio matching docs/product.md section 3
export const createCanonicalPortfolioInstruments =
  (): readonly ProjectionInstrument[] => [
    createTermDeposit({
      id: "bank-a-deposit",
      name: "Bank A Deposit",
      currency: "RUB",
      balance: 1_000_000,
      annualRate: 0.125,
      startDate: "2026-04-30",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-04-30",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: {
        kind: "transfer",
        targetInstrumentId: "bank-e-savings",
      },
      maturityAction: { kind: "withdraw" },
    }),
    createTermDeposit({
      id: "bank-b-deposit",
      name: "Bank B Deposit",
      currency: "RUB",
      balance: 1_000_000,
      annualRate: 0.13,
      startDate: "2026-05-15",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-05-15",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: {
        kind: "transfer",
        targetInstrumentId: "bank-e-savings",
      },
      maturityAction: { kind: "withdraw" },
    }),
    createTermDeposit({
      id: "bank-c-deposit",
      name: "Bank C Deposit",
      currency: "RUB",
      balance: 1_000_000,
      annualRate: 0.132,
      startDate: "2026-06-30",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-12-31",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: {
        kind: "transfer",
        targetInstrumentId: "bank-e-savings",
      },
      maturityAction: {
        kind: "rollover",
        targetInstrumentId: "bank-c-rollover-deposit",
      },
    }),
    createTermDeposit({
      id: "bank-c-rollover-deposit",
      name: "Bank C Rollover Deposit",
      currency: "RUB",
      balance: 0,
      annualRate: 0.105,
      startDate: "2026-12-31",
      balanceAnchorDate: "2026-12-31",
      maturityDate: "2027-09-30",
      payoutSchedule: { kind: "last_day_of_month" },
      capabilities: {
        replenishable: false,
        partialWithdrawalAllowed: false,
      },
      interestRouting: {
        kind: "transfer",
        targetInstrumentId: "bank-e-savings",
      },
      maturityAction: { kind: "withdraw" },
    }),
    createTermDeposit({
      id: "bank-d-deposit",
      name: "Bank D Deposit",
      currency: "RUB",
      balance: 1_000_000,
      annualRate: 0.12,
      startDate: "2026-05-10",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-11-10",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: {
        kind: "transfer",
        targetInstrumentId: "bank-e-savings",
      },
      maturityAction: { kind: "withdraw" },
    }),
    createSavingsAccount({
      id: "bank-e-savings",
      name: "Bank E Savings Account",
      currency: "RUB",
      balance: 50_000,
      annualRate: 0.122,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      accrualBasis: "daily_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      capabilities: {
        replenishable: true,
        partialWithdrawalAllowed: true,
      },
      interestRouting: { kind: "capitalize" },
    }),
    createTermDeposit({
      id: "bank-f-usd-deposit",
      name: "Bank F USD Deposit",
      currency: "USD",
      balance: 5_000,
      annualRate: 0.045,
      startDate: "2026-06-30",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-06-30",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "capitalize" },
      maturityAction: { kind: "withdraw" },
    }),
  ];

// build canonical portfolio projection input for integration tests and benchmarks
export const createCanonicalPortfolioInput = (): PortfolioProjectionInput => ({
  instruments: createCanonicalPortfolioInstruments(),
  calculationAnchorDate: CANONICAL_ANCHOR_DATE,
  horizonMonths: CANONICAL_HORIZON_MONTHS,
  displayCurrency: CANONICAL_DISPLAY_CURRENCY,
  fxRates: CANONICAL_FX_RATES,
});
