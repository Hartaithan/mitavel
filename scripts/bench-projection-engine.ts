/// <reference types="node" />

import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type {
  PortfolioProjectionInput,
  PortfolioProjectionResult,
} from "@/features/projection-engine/models/portfolio-projection";

type RunProjectionFn = (
  input: PortfolioProjectionInput,
) => PortfolioProjectionResult;

interface TimingSummary {
  readonly minMs: number;
  readonly medianMs: number;
  readonly maxMs: number;
}

interface BenchmarkWorkload {
  readonly name: string;
  readonly budgetMs: number;
  readonly input: PortfolioProjectionInput;
}

interface WorkloadReport {
  readonly name: string;
  readonly budgetMs: number;
  readonly singleRun: TimingSummary;
  readonly batchOfFive: TimingSummary;
  readonly passed: boolean;
}

const WARMUP_RUNS = 3;
const SINGLE_RUN_ITERATIONS = 10;
const BATCH_ITERATIONS = 5;
const BATCH_SIZE = 5;
const CANONICAL_BUDGET_MS = 50;
const EXTENDED_BUDGET_MS = 250;
const EXTENDED_HORIZON_MONTHS = 120;

// resolve an extensionless file path to an existing .ts file URL
const resolveTsFileUrl = (basePath: string): string | undefined => {
  const tsPath = `${basePath}.ts`;
  if (existsSync(tsPath)) {
    return pathToFileURL(tsPath).href;
  }
  if (existsSync(basePath)) {
    return pathToFileURL(basePath).href;
  }
  return undefined;
};

// register Node module resolution hooks for @/* aliases and extensionless relative .ts imports
const registerTsResolutionHooks = (): void => {
  registerHooks({
    resolve: (specifier, context, nextResolve) => {
      if (specifier.startsWith("@/")) {
        const target = path.resolve(process.cwd(), "src", specifier.slice(2));
        const resolvedUrl = resolveTsFileUrl(target);
        if (resolvedUrl !== undefined) {
          return { shortCircuit: true, url: resolvedUrl };
        }
      }
      if (
        (specifier.startsWith("./") || specifier.startsWith("../")) &&
        path.extname(specifier) === ""
      ) {
        const parentDir =
          context.parentURL !== undefined
            ? path.dirname(fileURLToPath(context.parentURL))
            : process.cwd();
        const target = path.resolve(parentDir, specifier);
        const resolvedUrl = resolveTsFileUrl(target);
        if (resolvedUrl !== undefined) {
          return { shortCircuit: true, url: resolvedUrl };
        }
      }
      return nextResolve(specifier, context);
    },
  });
};

// compute min, median, and max from a non-empty array of millisecond timings
const summarizeTimings = (samples: readonly number[]): TimingSummary => {
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const medianMs =
    sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return {
    minMs: sorted[0],
    medianMs,
    maxMs: sorted[sorted.length - 1],
  };
};

// measure single-run latency samples after warmup
const measureSingleRuns = (
  runProjection: RunProjectionFn,
  input: PortfolioProjectionInput,
): TimingSummary => {
  const samples: number[] = [];
  for (let i = 0; i < SINGLE_RUN_ITERATIONS; i += 1) {
    const start = performance.now();
    runProjection(input);
    samples.push(performance.now() - start);
  }
  return summarizeTimings(samples);
};

// measure batch-of-5 consecutive recalculation latency samples
const measureBatchRuns = (
  runProjection: RunProjectionFn,
  input: PortfolioProjectionInput,
): TimingSummary => {
  const samples: number[] = [];
  for (let batch = 0; batch < BATCH_ITERATIONS; batch += 1) {
    const start = performance.now();
    for (let i = 0; i < BATCH_SIZE; i += 1) {
      runProjection(input);
    }
    samples.push(performance.now() - start);
  }
  return summarizeTimings(samples);
};

// run warmup and timed single + batch measurements for a workload
const benchmarkWorkload = (
  runProjection: RunProjectionFn,
  workload: BenchmarkWorkload,
): WorkloadReport => {
  for (let i = 0; i < WARMUP_RUNS; i += 1) {
    runProjection(workload.input);
  }
  const singleRun = measureSingleRuns(runProjection, workload.input);
  const batchOfFive = measureBatchRuns(runProjection, workload.input);
  return {
    name: workload.name,
    budgetMs: workload.budgetMs,
    singleRun,
    batchOfFive,
    passed: singleRun.medianMs < workload.budgetMs,
  };
};

// build 10-instrument mix for the 120-month benchmark workload
const createExtendedInstruments = (
  createTermDeposit: (
    overrides?: Partial<
      Extract<ProjectionInstrument, { readonly kind: "term_deposit" }>
    >,
  ) => ProjectionInstrument,
  createSavingsAccount: (
    overrides?: Partial<
      Extract<ProjectionInstrument, { readonly kind: "savings_account" }>
    >,
  ) => ProjectionInstrument,
): readonly ProjectionInstrument[] => [
  createTermDeposit({
    id: "rub-dep-1",
    name: "RUB Term Deposit 1",
    currency: "RUB",
    balance: 1_500_000,
    annualRate: 0.145,
    startDate: "2026-06-01",
    balanceAnchorDate: "2026-10-01",
    maturityDate: "2027-06-01",
    payoutSchedule: { kind: "last_day_of_month" },
    interestRouting: { kind: "transfer", targetInstrumentId: "rub-sav-daily" },
    maturityAction: { kind: "rollover", targetInstrumentId: "rub-dep-1-roll" },
  }),
  createTermDeposit({
    id: "rub-dep-1-roll",
    name: "RUB Term Deposit 1 Rollover",
    currency: "RUB",
    balance: 0,
    annualRate: 0.125,
    startDate: "2027-06-01",
    balanceAnchorDate: "2027-06-01",
    maturityDate: "2029-06-01",
    payoutSchedule: { kind: "last_day_of_month" },
    interestRouting: { kind: "capitalize" },
    maturityAction: { kind: "transfer", targetInstrumentId: "rub-sav-daily" },
  }),
  createTermDeposit({
    id: "rub-dep-2",
    name: "RUB Term Deposit 2",
    currency: "RUB",
    balance: 900_000,
    annualRate: 0.138,
    startDate: "2026-08-15",
    balanceAnchorDate: "2026-10-01",
    maturityDate: "2028-08-15",
    payoutSchedule: { kind: "first_day_of_month" },
    interestRouting: { kind: "transfer", targetInstrumentId: "rub-sav-min" },
    maturityAction: { kind: "withdraw" },
  }),
  createTermDeposit({
    id: "rub-dep-3",
    name: "RUB Term Deposit 3",
    currency: "RUB",
    balance: 1_200_000,
    annualRate: 0.13,
    startDate: "2026-09-01",
    balanceAnchorDate: "2026-10-01",
    maturityDate: "2030-09-01",
    payoutSchedule: { kind: "day_of_month", day: 15 },
    interestRouting: { kind: "capitalize" },
    maturityAction: { kind: "withdraw" },
  }),
  createSavingsAccount({
    id: "rub-sav-daily",
    name: "RUB Daily Balance Savings",
    currency: "RUB",
    balance: 350_000,
    annualRate: 0.12,
    startDate: "2026-01-01",
    balanceAnchorDate: "2026-10-01",
    accrualBasis: "daily_balance",
    payoutSchedule: { kind: "first_day_of_month" },
    capabilities: { replenishable: true, partialWithdrawalAllowed: true },
    interestRouting: { kind: "capitalize" },
  }),
  createSavingsAccount({
    id: "rub-sav-min",
    name: "RUB Min Monthly Balance Savings",
    currency: "RUB",
    balance: 500_000,
    annualRate: 0.135,
    startDate: "2026-01-01",
    balanceAnchorDate: "2026-10-01",
    accrualBasis: "min_monthly_balance",
    payoutSchedule: { kind: "first_day_of_month" },
    capabilities: { replenishable: true, partialWithdrawalAllowed: true },
    interestRouting: { kind: "capitalize" },
  }),
  createTermDeposit({
    id: "usd-dep-1",
    name: "USD Term Deposit 1",
    currency: "USD",
    balance: 12_000,
    annualRate: 0.048,
    startDate: "2026-07-01",
    balanceAnchorDate: "2026-10-01",
    maturityDate: "2027-07-01",
    payoutSchedule: { kind: "last_day_of_month" },
    interestRouting: { kind: "transfer", targetInstrumentId: "usd-sav-daily" },
    maturityAction: { kind: "rollover", targetInstrumentId: "usd-dep-1-roll" },
  }),
  createTermDeposit({
    id: "usd-dep-1-roll",
    name: "USD Term Deposit 1 Rollover",
    currency: "USD",
    balance: 0,
    annualRate: 0.042,
    startDate: "2027-07-01",
    balanceAnchorDate: "2027-07-01",
    maturityDate: "2031-07-01",
    payoutSchedule: { kind: "last_day_of_month" },
    interestRouting: { kind: "transfer", targetInstrumentId: "usd-sav-daily" },
    maturityAction: { kind: "transfer", targetInstrumentId: "usd-sav-daily" },
  }),
  createTermDeposit({
    id: "usd-dep-2",
    name: "USD Term Deposit 2",
    currency: "USD",
    balance: 8_000,
    annualRate: 0.05,
    startDate: "2026-09-10",
    balanceAnchorDate: "2026-10-01",
    maturityDate: "2029-09-10",
    payoutSchedule: { kind: "at_maturity" },
    interestRouting: { kind: "capitalize" },
    maturityAction: { kind: "withdraw" },
  }),
  createSavingsAccount({
    id: "usd-sav-daily",
    name: "USD Daily Balance Savings",
    currency: "USD",
    balance: 4_500,
    annualRate: 0.04,
    startDate: "2026-01-01",
    balanceAnchorDate: "2026-10-01",
    accrualBasis: "daily_balance",
    payoutSchedule: { kind: "last_day_of_month" },
    capabilities: { replenishable: true, partialWithdrawalAllowed: true },
    interestRouting: { kind: "capitalize" },
  }),
];

// build recurring and one-off cash flow rules for the 120-month workload
const createExtendedCashFlowRules = (): readonly CashFlowRule[] => [
  {
    id: "cf-rub-monthly-contrib",
    name: "Monthly RUB Savings Top-Up",
    direction: "contribution",
    targetInstrumentId: "rub-sav-daily",
    amount: 45_000,
    schedule: {
      kind: "recurring",
      cadence: "monthly",
      startDate: "2026-11-01",
      dayOfMonth: 5,
    },
  },
  {
    id: "cf-rub-quarterly-contrib",
    name: "Quarterly RUB Reserve",
    direction: "contribution",
    targetInstrumentId: "rub-sav-min",
    amount: 120_000,
    schedule: {
      kind: "recurring",
      cadence: "quarterly",
      startDate: "2027-01-15",
    },
  },
  {
    id: "cf-rub-annual-withdrawal",
    name: "Annual RUB Vacation Spend",
    direction: "withdrawal",
    targetInstrumentId: "rub-sav-daily",
    amount: 250_000,
    schedule: {
      kind: "recurring",
      cadence: "annual",
      startDate: "2027-12-20",
    },
  },
  {
    id: "cf-usd-monthly-contrib",
    name: "Monthly USD Savings Top-Up",
    direction: "contribution",
    targetInstrumentId: "usd-sav-daily",
    amount: 400,
    schedule: {
      kind: "recurring",
      cadence: "monthly",
      startDate: "2026-11-10",
      dayOfMonth: 10,
    },
  },
  {
    id: "cf-rub-one-off-bonus",
    name: "One-Off RUB Bonus",
    direction: "contribution",
    targetInstrumentId: "rub-sav-min",
    amount: 300_000,
    schedule: { kind: "one_off", date: "2028-03-15" },
  },
  {
    id: "cf-usd-one-off-withdrawal",
    name: "One-Off USD Purchase",
    direction: "withdrawal",
    targetInstrumentId: "usd-sav-daily",
    amount: 2_500,
    schedule: { kind: "one_off", date: "2030-06-01" },
  },
];

// format timing summary as fixed-precision milliseconds
const formatSummary = (summary: TimingSummary): string =>
  `min=${summary.minMs.toFixed(2)}ms median=${summary.medianMs.toFixed(2)}ms max=${summary.maxMs.toFixed(2)}ms`;

// log benchmark report and mark exitCode=1 if any workload exceeds budget
const printReports = (reports: readonly WorkloadReport[]): void => {
  console.info("Projection Engine Benchmarks");
  for (const report of reports) {
    const status = report.passed ? "PASS" : "FAIL";
    console.info(
      `[${status}] ${report.name} (budget < ${report.budgetMs}ms): single(${formatSummary(report.singleRun)}) | batch-of-${BATCH_SIZE}(${formatSummary(report.batchOfFive)})`,
    );
    if (!report.passed) {
      console.error(
        `Budget exceeded for ${report.name}: median ${report.singleRun.medianMs.toFixed(2)}ms >= ${report.budgetMs}ms`,
      );
      process.exitCode = 1;
    }
  }
};

// initialize hooks, load engine/fixtures dynamically, and run benchmarks
const main = async (): Promise<void> => {
  registerTsResolutionHooks();

  const [
    { runPortfolioProjection },
    {
      CANONICAL_ANCHOR_DATE,
      CANONICAL_DISPLAY_CURRENCY,
      CANONICAL_FX_RATES,
      createCanonicalPortfolioInput,
    },
    { createSavingsAccount, createTermDeposit },
  ] = await Promise.all([
    import("@/features/projection-engine/engine/portfolio-projection"),
    import("../tests/fixtures/canonical-portfolio"),
    import("../tests/fixtures/instruments"),
  ]);

  const workloads: readonly BenchmarkWorkload[] = [
    {
      name: "canonical-18m",
      budgetMs: CANONICAL_BUDGET_MS,
      input: createCanonicalPortfolioInput(),
    },
    {
      name: "extended-120m-10-instruments",
      budgetMs: EXTENDED_BUDGET_MS,
      input: {
        instruments: createExtendedInstruments(
          createTermDeposit,
          createSavingsAccount,
        ),
        cashFlowRules: createExtendedCashFlowRules(),
        calculationAnchorDate: CANONICAL_ANCHOR_DATE,
        horizonMonths: EXTENDED_HORIZON_MONTHS,
        displayCurrency: CANONICAL_DISPLAY_CURRENCY,
        fxRates: CANONICAL_FX_RATES,
      },
    },
  ];

  const reports = workloads.map((workload) =>
    benchmarkWorkload(runPortfolioProjection, workload),
  );
  printReports(reports);
};

void main();
