import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { PayoutSchedule } from "@/features/projection-engine/models/instrument";
import { daysInMonth } from "@/features/projection-engine/utils/calendar-date";
import {
  assertValidPayoutSchedule,
  isMaturityPayoutDate,
  isScheduledPayoutDate,
  shouldPayoutOnDate,
} from "@/features/projection-engine/utils/payout-schedule";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../../tests/fixtures/instruments";

describe("assertValidPayoutSchedule", () => {
  it("accepts valid periodic and at_maturity schedules", () => {
    expect(() =>
      assertValidPayoutSchedule({ kind: "first_day_of_month" }),
    ).not.toThrow();
    expect(() =>
      assertValidPayoutSchedule({ kind: "last_day_of_month" }),
    ).not.toThrow();
    expect(() =>
      assertValidPayoutSchedule({ kind: "day_of_month", day: 1 }),
    ).not.toThrow();
    expect(() =>
      assertValidPayoutSchedule({ kind: "day_of_month", day: 31 }),
    ).not.toThrow();
    expect(() =>
      assertValidPayoutSchedule({ kind: "at_maturity" }, "term_deposit"),
    ).not.toThrow();
  });

  it("rejects out-of-range or non-integer day_of_month values", () => {
    const invalidDays = [0, -1, 32, 1.5, Number.NaN, Number.POSITIVE_INFINITY];

    for (const day of invalidDays) {
      expect(() =>
        assertValidPayoutSchedule({ kind: "day_of_month", day }),
      ).toThrow(RangeError);
    }
  });

  it("rejects at_maturity on savings_account and unknown kinds", () => {
    expect(() =>
      assertValidPayoutSchedule({ kind: "at_maturity" }, "savings_account"),
    ).toThrow(RangeError);

    expect(() =>
      assertValidPayoutSchedule({
        kind: "weekly",
      } as unknown as PayoutSchedule),
    ).toThrow(RangeError);
  });
});

describe("isScheduledPayoutDate", () => {
  it("matches first_day_of_month and last_day_of_month schedules", () => {
    expect(
      isScheduledPayoutDate("2026-10-01", { kind: "first_day_of_month" }),
    ).toBe(true);
    expect(
      isScheduledPayoutDate("2026-10-02", { kind: "first_day_of_month" }),
    ).toBe(false);

    expect(
      isScheduledPayoutDate("2026-02-28", { kind: "last_day_of_month" }),
    ).toBe(true);
    expect(
      isScheduledPayoutDate("2028-02-28", { kind: "last_day_of_month" }),
    ).toBe(false);
    expect(
      isScheduledPayoutDate("2028-02-29", { kind: "last_day_of_month" }),
    ).toBe(true);
  });

  it("clamps day_of_month to the target month length", () => {
    const day31: PayoutSchedule = { kind: "day_of_month", day: 31 };

    expect(isScheduledPayoutDate("2026-02-28", day31)).toBe(true);
    expect(isScheduledPayoutDate("2028-02-29", day31)).toBe(true);
    expect(isScheduledPayoutDate("2028-02-28", day31)).toBe(false);
    expect(isScheduledPayoutDate("2026-04-30", day31)).toBe(true);
    expect(isScheduledPayoutDate("2026-10-31", day31)).toBe(true);
    expect(isScheduledPayoutDate("2026-10-30", day31)).toBe(false);
  });

  it("matches at_maturity only on maturityDate and requires valid maturityDate", () => {
    expect(
      isScheduledPayoutDate(
        "2027-05-15",
        { kind: "at_maturity" },
        "2027-05-15",
      ),
    ).toBe(true);
    expect(
      isScheduledPayoutDate(
        "2027-05-14",
        { kind: "at_maturity" },
        "2027-05-15",
      ),
    ).toBe(false);
    expect(() =>
      isScheduledPayoutDate("2027-05-15", { kind: "at_maturity" }),
    ).toThrow(RangeError);
  });
});

describe("isMaturityPayoutDate and shouldPayoutOnDate", () => {
  it("identifies maturity dates only for term deposits", () => {
    const deposit = createTermDeposit({ maturityDate: "2027-05-15" });
    const savings = createSavingsAccount();

    expect(isMaturityPayoutDate("2027-05-15", deposit)).toBe(true);
    expect(isMaturityPayoutDate("2027-04-30", deposit)).toBe(false);
    expect(isMaturityPayoutDate("2027-05-15", savings)).toBe(false);
  });

  it("emits periodic payouts before maturity, final payout on maturity, and nothing after", () => {
    const deposit = createTermDeposit({
      maturityDate: "2027-05-15",
      payoutSchedule: { kind: "last_day_of_month" },
    });

    expect(shouldPayoutOnDate("2027-04-30", deposit)).toEqual({
      shouldPay: true,
      isMaturityPayout: false,
    });
    expect(shouldPayoutOnDate("2027-05-01", deposit)).toEqual({
      shouldPay: false,
      isMaturityPayout: false,
    });
    expect(shouldPayoutOnDate("2027-05-15", deposit)).toEqual({
      shouldPay: true,
      isMaturityPayout: true,
    });
    expect(shouldPayoutOnDate("2027-05-31", deposit)).toEqual({
      shouldPay: false,
      isMaturityPayout: false,
    });
  });

  it("checks savings account payout dates without maturity transitions", () => {
    const savings = createSavingsAccount({
      payoutSchedule: { kind: "day_of_month", day: 31 },
    });

    expect(shouldPayoutOnDate("2026-04-30", savings)).toEqual({
      shouldPay: true,
      isMaturityPayout: false,
    });
    expect(shouldPayoutOnDate("2026-04-15", savings)).toEqual({
      shouldPay: false,
      isMaturityPayout: false,
    });
  });

  it("handles maturity on the 1st of the month and on February 28/29", () => {
    const firstDayMaturity = createTermDeposit({
      maturityDate: "2027-05-01",
      payoutSchedule: { kind: "last_day_of_month" },
    });
    expect(shouldPayoutOnDate("2027-04-30", firstDayMaturity)).toEqual({
      shouldPay: true,
      isMaturityPayout: false,
    });
    expect(shouldPayoutOnDate("2027-05-01", firstDayMaturity)).toEqual({
      shouldPay: true,
      isMaturityPayout: true,
    });

    const febNonLeap = createTermDeposit({
      maturityDate: "2026-02-28",
      payoutSchedule: { kind: "last_day_of_month" },
    });
    expect(shouldPayoutOnDate("2026-02-28", febNonLeap)).toEqual({
      shouldPay: true,
      isMaturityPayout: true,
    });

    const febLeap = createTermDeposit({
      maturityDate: "2028-02-29",
      payoutSchedule: { kind: "last_day_of_month" },
    });
    expect(shouldPayoutOnDate("2028-02-28", febLeap)).toEqual({
      shouldPay: false,
      isMaturityPayout: false,
    });
    expect(shouldPayoutOnDate("2028-02-29", febLeap)).toEqual({
      shouldPay: true,
      isMaturityPayout: true,
    });
  });

  it("clamps day_of_month across all 12 months in leap and non-leap years", () => {
    const schedule: PayoutSchedule = { kind: "day_of_month", day: 31 };

    for (const year of [2026, 2028]) {
      for (let month = 1; month <= 12; month += 1) {
        const expectedDay = String(daysInMonth(year, month)).padStart(2, "0");
        const monthStr = String(month).padStart(2, "0");
        const matchDate = `${year}-${monthStr}-${expectedDay}` as CalendarDate;
        const nonMatchDate = `${year}-${monthStr}-15` as CalendarDate;

        expect(isScheduledPayoutDate(matchDate, schedule)).toBe(true);
        expect(isScheduledPayoutDate(nonMatchDate, schedule)).toBe(false);
      }
    }
  });
});
