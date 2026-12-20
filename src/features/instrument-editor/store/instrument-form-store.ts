import { INSTRUMENT_FIELD_CONFIG } from "@/features/instrument-editor/constants/instrument-form";
import type {
  CreateInstrumentFormStoreParams,
  InstrumentFormDraft,
  InstrumentFormError,
  InstrumentFormFieldErrors,
  InstrumentFormFieldName,
  InstrumentFormStore,
  InstrumentFormStoreApi,
} from "@/features/instrument-editor/models/instrument-form";
import { isInstrumentDraftDirty } from "@/features/instrument-editor/utils/instrument-form-equality";
import { hasLayerTwoFieldError } from "@/features/instrument-editor/utils/instrument-form-helpers";
import {
  applyAccrualBasisChange,
  applyDraftFieldChange,
  applyInstrumentKindChange,
  applyInstrumentStartDateChange,
} from "@/features/instrument-editor/utils/instrument-form-transitions";
import { validateInstrumentForm } from "@/features/instrument-editor/utils/instrument-form-validation";
import { createStore } from "zustand/vanilla";

const EMPTY_FIELD_ERRORS: InstrumentFormFieldErrors = {};
const EMPTY_FORM_ERRORS: readonly InstrumentFormError[] = [];

type MutableFieldErrors = Partial<
  Record<InstrumentFormFieldName, InstrumentFormError>
>;

const omitFieldErrors = (
  fieldErrors: InstrumentFormFieldErrors,
  fields: readonly InstrumentFormFieldName[],
): InstrumentFormFieldErrors => {
  let next: MutableFieldErrors | undefined;
  for (const field of fields) {
    if (fieldErrors[field] === undefined) continue;
    next ??= { ...fieldErrors };
    delete next[field];
  }
  return next ?? fieldErrors;
};

const applyDraftUpdate = (
  state: InstrumentFormStore,
  nextDraft: InstrumentFormDraft,
  clearedField: InstrumentFormFieldName,
): Partial<InstrumentFormStore> => ({
  draft: nextDraft,
  fieldErrors: omitFieldErrors(
    state.fieldErrors,
    INSTRUMENT_FIELD_CONFIG[clearedField].clearsErrors,
  ),
  formErrors:
    state.formErrors.length > 0 ? EMPTY_FORM_ERRORS : state.formErrors,
});

export const createInstrumentFormStore = ({
  initialState,
  calculationAnchorDate,
  onClose,
}: CreateInstrumentFormStoreParams): InstrumentFormStoreApi =>
  createStore<InstrumentFormStore>((set, get) => ({
    id: initialState.id,
    isEdit: initialState.isEdit,
    initialDraft: initialState.draft,
    draft: initialState.draft,
    fieldErrors: EMPTY_FIELD_ERRORS,
    formErrors: EMPTY_FORM_ERRORS,
    rulesExpanded: false,
    activeDialog: "none",

    setField: (field, value) => {
      const currentDraft = get().draft;
      const nextDraft = applyDraftFieldChange(currentDraft, field, value);
      if (nextDraft === currentDraft) return;
      set((state) => applyDraftUpdate(state, nextDraft, field));
    },

    changeKind: (nextKind) => {
      const { draft, isEdit } = get();
      if (draft.kind === nextKind) return;
      set({
        draft: applyInstrumentKindChange(
          draft,
          isEdit,
          nextKind,
          calculationAnchorDate,
        ),
        fieldErrors: EMPTY_FIELD_ERRORS,
        formErrors: EMPTY_FORM_ERRORS,
      });
    },

    changeStartDate: (nextStartDate) => {
      const currentDraft = get().draft;
      const nextDraft = applyInstrumentStartDateChange(
        currentDraft,
        nextStartDate,
        calculationAnchorDate,
      );
      if (nextDraft === currentDraft) return;
      set((state) => applyDraftUpdate(state, nextDraft, "startDate"));
    },

    changeAccrualBasis: (nextBasis) => {
      const currentDraft = get().draft;
      const nextDraft = applyAccrualBasisChange(currentDraft, nextBasis);
      if (nextDraft === currentDraft) return;
      set((state) => applyDraftUpdate(state, nextDraft, "accrualBasis"));
    },

    setRulesExpanded: (expanded) => set({ rulesExpanded: expanded }),

    setActiveDialog: (dialog) => set({ activeDialog: dialog }),

    requestClose: () => {
      const state = get();
      if (state.activeDialog !== "none") {
        set({ activeDialog: "none" });
        return "dismissed_dialog";
      }
      if (isInstrumentDraftDirty(state.initialDraft, state.draft)) {
        set({ activeDialog: "discard" });
        return "prompted_discard";
      }
      onClose();
      return "closed";
    },

    confirmDiscard: () => {
      set({ activeDialog: "none" });
      onClose();
    },

    submit: (snapshot) => {
      const { id, isEdit, draft } = get();
      const result = validateInstrumentForm({
        state: { id, isEdit, draft },
        snapshot,
      });
      if (!result.ok) {
        set((state) => ({
          fieldErrors: result.fieldErrors,
          formErrors: result.formErrors,
          rulesExpanded:
            state.rulesExpanded || hasLayerTwoFieldError(result.fieldErrors),
        }));
        return result;
      }
      set({
        fieldErrors: EMPTY_FIELD_ERRORS,
        formErrors: EMPTY_FORM_ERRORS,
      });
      return result;
    },
  }));
