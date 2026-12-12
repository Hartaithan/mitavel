import type {
  InstrumentId,
  SavingsAccountInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";

// create a baseline term deposit fixture with optional overrides
export const createTermDeposit = (
  overrides: Partial<TermDepositInstrument> & {
    readonly id?: InstrumentId;
  } = {},
): TermDepositInstrument => ({
  id: "dep-1",
  currency: "RUB",
  balance: 100_000,
  annualRate: 0.12,
  startDate: "2026-01-01",
  balanceAnchorDate: "2026-01-01",
  maturityDate: "2027-01-01",
  payoutSchedule: { kind: "last_day_of_month" },
  capabilities: {
    replenishable: false,
    partialWithdrawalAllowed: false,
  },
  interestRouting: { kind: "withdraw" },
  kind: "term_deposit",
  ...overrides,
});

// create a baseline savings account fixture with optional overrides
export const createSavingsAccount = (
  overrides: Partial<SavingsAccountInstrument> & {
    readonly id?: InstrumentId;
  } = {},
): SavingsAccountInstrument => ({
  id: "sav-1",
  currency: "RUB",
  balance: 50_000,
  annualRate: 0.1,
  startDate: "2026-01-01",
  balanceAnchorDate: "2026-01-01",
  accrualBasis: "daily_balance",
  payoutSchedule: { kind: "first_day_of_month" },
  capabilities: {
    replenishable: true,
    partialWithdrawalAllowed: true,
  },
  interestRouting: { kind: "capitalize" },
  kind: "savings_account",
  ...overrides,
});
