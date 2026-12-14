import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import { assertCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import { DEFAULT_HORIZON_MONTHS } from "@/store/constants/persistence";
import type {
  PersistedPortfolioData,
  PortfolioSnapshot,
} from "@/store/models/portfolio";

export const getTodayCalendarDate = (): CalendarDate => {
  const now = new Date();
  const year = String(now.getFullYear()).padStart(4, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return assertCalendarDate(`${year}-${month}-${day}`, "today calendar date");
};

export const createEmptyPortfolioSnapshot = (
  calculationAnchorDate: CalendarDate = getTodayCalendarDate(),
): PortfolioSnapshot => ({
  instruments: [],
  cashFlowRules: [],
  calculationAnchorDate,
  horizonMonths: DEFAULT_HORIZON_MONTHS,
});

export const createDefaultPersistedPortfolioData = (
  calculationAnchorDate: CalendarDate = getTodayCalendarDate(),
): PersistedPortfolioData => ({
  savedBaseline: createEmptyPortfolioSnapshot(calculationAnchorDate),
  workingDraft: createEmptyPortfolioSnapshot(calculationAnchorDate),
});
