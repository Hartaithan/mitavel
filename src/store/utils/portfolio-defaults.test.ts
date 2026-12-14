import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import { DEFAULT_HORIZON_MONTHS } from "@/store/constants/persistence";
import {
  createDefaultPersistedPortfolioData,
  createEmptyPortfolioSnapshot,
  getTodayCalendarDate,
} from "@/store/utils/portfolio-defaults";
import { CANONICAL_ANCHOR_DATE } from "../../../tests/fixtures/canonical-portfolio";

describe("getTodayCalendarDate", () => {
  it("returns a valid CalendarDate string", () => {
    const today = getTodayCalendarDate();
    expect(isValidCalendarDate(today)).toBe(true);
  });
});

describe("createEmptyPortfolioSnapshot", () => {
  it("creates an empty snapshot with the provided anchor date and default horizon", () => {
    expect(createEmptyPortfolioSnapshot(CANONICAL_ANCHOR_DATE)).toEqual({
      instruments: [],
      cashFlowRules: [],
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      horizonMonths: DEFAULT_HORIZON_MONTHS,
    });
  });

  it("defaults calculationAnchorDate to getTodayCalendarDate()", () => {
    const snapshot = createEmptyPortfolioSnapshot();
    expect(isValidCalendarDate(snapshot.calculationAnchorDate)).toBe(true);
    expect(snapshot.instruments).toEqual([]);
    expect(snapshot.cashFlowRules).toEqual([]);
    expect(snapshot.horizonMonths).toBe(DEFAULT_HORIZON_MONTHS);
  });
});

describe("createDefaultPersistedPortfolioData", () => {
  it("creates distinct savedBaseline and workingDraft snapshots with matching defaults", () => {
    const data = createDefaultPersistedPortfolioData(CANONICAL_ANCHOR_DATE);
    const expected = createEmptyPortfolioSnapshot(CANONICAL_ANCHOR_DATE);

    expect(data.savedBaseline).toEqual(expected);
    expect(data.workingDraft).toEqual(expected);
    expect(data.savedBaseline).not.toBe(data.workingDraft);
  });
});
