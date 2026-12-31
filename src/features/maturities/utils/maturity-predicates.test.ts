import {
  createSavingsAccount,
  createTermDeposit,
} from "@/../tests/fixtures/instruments";
import { hasUpcomingTermDeposits } from "@/features/maturities/utils/maturity-predicates";

describe("hasUpcomingTermDeposits", () => {
  it("returns false for an empty instruments array", () => {
    expect(hasUpcomingTermDeposits([], "2026-06-01")).toBe(false);
  });

  it("returns false for a savings-only portfolio", () => {
    const instruments = [
      createSavingsAccount({ id: "sav-1" }),
      createSavingsAccount({
        id: "sav-2",
        accrualBasis: "min_monthly_balance",
      }),
    ];

    expect(hasUpcomingTermDeposits(instruments, "2026-06-01")).toBe(false);
  });

  it("returns false when every term deposit matured before the calculation anchor date", () => {
    const instruments = [
      createTermDeposit({
        id: "dep-1",
        startDate: "2025-01-01",
        maturityDate: "2026-05-31",
      }),
    ];

    expect(hasUpcomingTermDeposits(instruments, "2026-06-01")).toBe(false);
  });

  it("returns true on the exact boundary when maturityDate equals calculationAnchorDate", () => {
    const instruments = [
      createTermDeposit({
        id: "dep-1",
        startDate: "2025-06-01",
        maturityDate: "2026-06-01",
      }),
    ];

    expect(hasUpcomingTermDeposits(instruments, "2026-06-01")).toBe(true);
  });

  it("returns true for an upcoming active term deposit", () => {
    const instruments = [
      createTermDeposit({
        id: "dep-1",
        startDate: "2026-01-01",
        maturityDate: "2026-12-01",
      }),
    ];

    expect(hasUpcomingTermDeposits(instruments, "2026-06-01")).toBe(true);
  });

  it("returns true for an upcoming planned term deposit starting after the anchor date", () => {
    const instruments = [
      createTermDeposit({
        id: "dep-1",
        startDate: "2026-09-01",
        maturityDate: "2027-03-01",
      }),
    ];

    expect(hasUpcomingTermDeposits(instruments, "2026-06-01")).toBe(true);
  });

  it("returns true for a mixed portfolio containing savings, already-matured, and upcoming term deposits", () => {
    const instruments = [
      createSavingsAccount({ id: "sav-1" }),
      createTermDeposit({
        id: "dep-matured",
        startDate: "2025-01-01",
        maturityDate: "2026-05-31",
      }),
      createTermDeposit({
        id: "dep-upcoming",
        startDate: "2026-01-01",
        maturityDate: "2026-10-01",
      }),
    ];

    expect(hasUpcomingTermDeposits(instruments, "2026-06-01")).toBe(true);
  });
});
