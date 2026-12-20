import { MIN_MONTHLY_REQUIRED_PAYOUT_KIND } from "@/features/instrument-editor/constants/instrument-form";
import type { InstrumentFormValues } from "@/features/instrument-editor/models/instrument-form";
import { isDateAfter } from "@/features/portfolio/utils/instrument-predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  SavingsAccrualBasis,
  SavingsPayoutSchedule,
} from "@/features/projection-engine/models/instrument";

export const isPlannedFormValues = (
  values: InstrumentFormValues,
  calculationAnchorDate: CalendarDate,
): boolean => isDateAfter(values.core.startDate, calculationAnchorDate);

export const isSavingsPayoutAllowedForAccrualBasis = (
  accrualBasis: SavingsAccrualBasis,
  payoutKind: SavingsPayoutSchedule["kind"],
): boolean =>
  accrualBasis !== "min_monthly_balance" ||
  payoutKind === MIN_MONTHLY_REQUIRED_PAYOUT_KIND;
