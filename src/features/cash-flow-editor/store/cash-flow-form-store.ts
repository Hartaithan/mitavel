import type {
  CashFlowFormDraft,
  CashFlowFormError,
  CashFlowFormFieldErrors,
  CashFlowFormFieldName,
  CashFlowFormStore,
  CashFlowFormStoreApi,
  CreateCashFlowFormStoreParams,
} from "@/features/cash-flow-editor/models/cash-flow-form";
import {
  applyCashFlowDirectionChange,
  isCashFlowDraftDirty,
} from "@/features/cash-flow-editor/utils/cash-flow-form";
import { validateCashFlowForm } from "@/features/cash-flow-editor/utils/cash-flow-form-validation";
import { createStore } from "zustand/vanilla";

const EMPTY_FIELD_ERRORS: CashFlowFormFieldErrors = {};
const EMPTY_FORM_ERRORS: readonly CashFlowFormError[] = [];

type MutableFieldErrors = Partial<
  Record<CashFlowFormFieldName, CashFlowFormError>
>;

// define which inline field errors clear when each draft field changes
const FIELD_ERROR_CLEAR_MAP: Readonly<
  Record<CashFlowFormFieldName, readonly CashFlowFormFieldName[]>
> = {
  name: [],
  direction: ["direction", "targetInstrumentId"],
  targetInstrumentId: ["targetInstrumentId"],
  amount: ["amount"],
  scheduleKind: ["date", "startDate", "endDate", "dayOfMonth"],
  cadence: ["cadence", "dayOfMonth"],
  date: ["date"],
  startDate: ["startDate", "endDate"],
  endDate: ["endDate"],
  dayOfMonth: ["dayOfMonth"],
};

// return a copy of fieldErrors with the specified keys removed, or the same reference if unchanged
const omitFieldErrors = (
  fieldErrors: CashFlowFormFieldErrors,
  fields: readonly CashFlowFormFieldName[],
): CashFlowFormFieldErrors => {
  let next: MutableFieldErrors | undefined;
  for (const field of fields) {
    if (fieldErrors[field] === undefined) continue;
    next ??= { ...fieldErrors };
    delete next[field];
  }
  return next ?? fieldErrors;
};

// clear field-specific and top-level form errors after editing a field
const clearErrorsForField = (
  state: CashFlowFormStore,
  field: CashFlowFormFieldName,
): Pick<CashFlowFormStore, "fieldErrors" | "formErrors"> => ({
  fieldErrors: omitFieldErrors(state.fieldErrors, FIELD_ERROR_CLEAR_MAP[field]),
  formErrors:
    state.formErrors.length > 0 ? EMPTY_FORM_ERRORS : state.formErrors,
});

// create a headless vanilla Zustand store for the add/edit cash-flow rule session
export const createCashFlowFormStore = ({
  initialState,
  calculationAnchorDate,
  onClose,
}: CreateCashFlowFormStoreParams): CashFlowFormStoreApi =>
  createStore<CashFlowFormStore>((set, get) => {
    // update a single draft field, clear related errors, and dismiss the cleared-target notice once a target is picked
    const updateDraftField = <K extends CashFlowFormFieldName>(
      field: K,
      value: CashFlowFormDraft[K],
    ): void => {
      const currentDraft = get().draft;
      if (currentDraft[field] === value) return;
      const nextDraft: CashFlowFormDraft = {
        ...currentDraft,
        [field]: value,
      };
      set((state) => ({
        draft: nextDraft,
        ...clearErrorsForField(state, field),
        targetClearedOnDirectionChange:
          field === "targetInstrumentId" && value !== ""
            ? false
            : state.targetClearedOnDirectionChange,
      }));
    };

    return {
      id: initialState.id,
      isEdit: initialState.isEdit,
      initialDraft: initialState.draft,
      draft: initialState.draft,
      fieldErrors: EMPTY_FIELD_ERRORS,
      formErrors: EMPTY_FORM_ERRORS,
      targetClearedOnDirectionChange: false,
      activeDialog: "none",

      setField: updateDraftField,

      // switch direction and clear targetInstrumentId if the selected instrument is incompatible
      changeDirection: (nextDirection, instruments) => {
        const currentDraft = get().draft;
        const result = applyCashFlowDirectionChange({
          draft: currentDraft,
          nextDirection,
          instruments,
          calculationAnchorDate,
        });
        if (result.draft === currentDraft) return;
        set((state) => ({
          draft: result.draft,
          ...clearErrorsForField(state, "direction"),
          targetClearedOnDirectionChange: result.targetCleared,
        }));
      },

      // toggle between recurring and one_off while preserving inactive date inputs in draft
      changeScheduleKind: (nextKind) =>
        updateDraftField("scheduleKind", nextKind),

      changeCadence: (nextCadence) => updateDraftField("cadence", nextCadence),

      clearEndDate: () => updateDraftField("endDate", ""),

      setActiveDialog: (dialog) => set({ activeDialog: dialog }),

      // resolve modal dismiss in priority order: active confirmation dialog -> discard prompt -> close
      requestClose: () => {
        const state = get();
        if (state.activeDialog !== "none") {
          set({ activeDialog: "none" });
          return "dismissed_dialog";
        }
        if (isCashFlowDraftDirty(state.initialDraft, state.draft)) {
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

      // validate the current draft against the portfolio snapshot and update inline/form error state
      submit: (snapshot) => {
        const { id, isEdit, draft } = get();
        const result = validateCashFlowForm({
          state: { id, isEdit, draft },
          snapshot,
        });
        if (!result.ok) {
          set({
            fieldErrors: result.fieldErrors,
            formErrors: result.formErrors,
          });
          return result;
        }
        set({
          fieldErrors: EMPTY_FIELD_ERRORS,
          formErrors: EMPTY_FORM_ERRORS,
          targetClearedOnDirectionChange: false,
        });
        return result;
      },
    };
  });
