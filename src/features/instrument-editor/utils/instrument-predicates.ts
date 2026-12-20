import {
  INSTRUMENT_FIELD_CONFIG,
  MIN_MONTHLY_REQUIRED_PAYOUT_KIND,
} from "@/features/instrument-editor/constants/instrument-form";
import type {
  InstrumentFormDraft,
  InstrumentFormFieldName,
} from "@/features/instrument-editor/models/instrument-form";
import { isDateAfter } from "@/features/portfolio/utils/instrument-predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  SavingsAccrualBasis,
  SavingsPayoutSchedule,
} from "@/features/projection-engine/models/instrument";

export const isPlannedFormDraft = (
  draft: InstrumentFormDraft,
  calculationAnchorDate: CalendarDate,
): boolean => isDateAfter(draft.startDate, calculationAnchorDate);

export const isSavingsPayoutAllowedForAccrualBasis = (
  accrualBasis: SavingsAccrualBasis,
  payoutKind: SavingsPayoutSchedule["kind"],
): boolean =>
  accrualBasis !== "min_monthly_balance" ||
  payoutKind === MIN_MONTHLY_REQUIRED_PAYOUT_KIND;

export const isFieldActiveInDraft = (
  field: InstrumentFormFieldName,
  draft: InstrumentFormDraft,
): boolean => {
  const { appliesTo } = INSTRUMENT_FIELD_CONFIG[field];
  if (appliesTo !== "all" && appliesTo !== draft.kind) return false;
  if (field === "payoutDay") return draft.payoutScheduleKind === "day_of_month";
  if (field === "routingTargetInstrumentId") {
    return draft.interestRoutingKind === "transfer";
  }
  if (field === "maturityTargetInstrumentId") {
    return draft.maturityActionKind !== "withdraw";
  }
  if (field === "rolloverAmount") {
    return draft.maturityActionKind === "rollover";
  }
  return true;
};
