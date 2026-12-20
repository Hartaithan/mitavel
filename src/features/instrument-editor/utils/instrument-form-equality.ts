import { INSTRUMENT_FORM_FIELD_NAMES } from "@/features/instrument-editor/constants/instrument-form";
import type { InstrumentFormDraft } from "@/features/instrument-editor/models/instrument-form";
import { isFieldActiveInDraft } from "@/features/instrument-editor/utils/instrument-predicates";

export const isInstrumentDraftDirty = (
  initial: InstrumentFormDraft,
  current: InstrumentFormDraft,
): boolean => {
  if (initial.kind !== current.kind) return true;
  for (const field of INSTRUMENT_FORM_FIELD_NAMES) {
    if (!isFieldActiveInDraft(field, current)) continue;
    if (initial[field] !== current[field]) return true;
  }
  return false;
};
