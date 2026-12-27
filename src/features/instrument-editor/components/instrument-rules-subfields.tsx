import { FormSelectField } from "@/features/form/components/form-select-field";
import { FormSwitchField } from "@/features/form/components/form-switch-field";
import { FormTextField } from "@/features/form/components/form-text-field";
import type { SelectOptionCollection } from "@/features/form/models/select";
import {
  FORM_CARD_SURFACE_CLASS,
  FORM_COLUMN_CLASS,
  FORM_ROW_CLASS,
} from "@/features/form/utils/field-styles";
import { createSelectOptions } from "@/features/form/utils/select-options";
import {
  useInstrumentFormActions,
  useInstrumentFormSelector,
} from "@/features/instrument-editor/components/instrument-form-store-context";
import { MATURITY_ACTION_OPTIONS } from "@/features/instrument-editor/constants/instrument-form";
import type { GetCompatibleMaturityTargetsParams } from "@/features/instrument-editor/models/instrument-form";
import { buildTargetInstrumentOptions } from "@/features/instrument-editor/utils/instrument-form-helpers";
import {
  getCompatibleMaturityTransferTargets,
  getCompatibleRolloverTargets,
} from "@/features/instrument-editor/utils/instrument-form-targets";
import type { InstrumentId } from "@/features/projection-engine/models/instrument";
import type { MaturityActionKind } from "@/features/projection-engine/models/maturity";
import { useInstruments } from "@/hooks/use-portfolio";
import { useI18n, useT } from "@/i18n/hooks";
import type { I18n } from "@/i18n/models/i18n";
import { cn } from "@/utils/styles";
import type { FC } from "react";
import { View } from "react-native";

interface FieldLayoutProps {
  readonly className?: string;
}

const SWITCH_FIELD_CLASS = cn(
  "min-h-11 justify-center rounded-xl border border-border px-3.5 py-2",
  FORM_CARD_SURFACE_CLASS,
);

const EMPTY_TARGET_OPTIONS: SelectOptionCollection<InstrumentId> =
  createSelectOptions([]);

const resolveMaturityTargetOptions = (
  i18n: I18n,
  actionKind: MaturityActionKind,
  params: GetCompatibleMaturityTargetsParams,
): SelectOptionCollection<InstrumentId> => {
  if (actionKind === "rollover") {
    return buildTargetInstrumentOptions(
      i18n,
      getCompatibleRolloverTargets(params),
    );
  }
  if (actionKind === "transfer") {
    return buildTargetInstrumentOptions(
      i18n,
      getCompatibleMaturityTransferTargets(params),
    );
  }
  return EMPTY_TARGET_OPTIONS;
};

const getEmptyMaturityTargetsHint = (
  i18n: I18n,
  actionKind: MaturityActionKind,
  targetCount: number,
): string | undefined => {
  const { t } = i18n;
  if (targetCount > 0) return undefined;
  if (actionKind === "rollover") {
    return t("portfolio.form.rules.noCompatibleRolloverTargets");
  }
  return t("portfolio.form.rules.noCompatibleTransferTargets");
};

const MaturityActionField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const maturityActionKind = useInstrumentFormSelector(
    (state) => state.draft.maturityActionKind,
  );
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.maturityActionKind,
  );
  const { setField } = useInstrumentFormActions();

  return (
    <FormSelectField
      label={t("portfolio.form.rules.maturityActionLabel")}
      value={maturityActionKind}
      options={MATURITY_ACTION_OPTIONS}
      placeholder={t("portfolio.form.rules.maturityActionLabel")}
      onValueChange={(nextAction) => setField("maturityActionKind", nextAction)}
      error={error}
      triggerClassName={FORM_CARD_SURFACE_CLASS}
      className={className}
    />
  );
};

const MaturityTargetField: FC<FieldLayoutProps> = ({ className }) => {
  const i18n = useI18n();
  const { t } = i18n;
  const instruments = useInstruments();
  const id = useInstrumentFormSelector((state) => state.id);
  const currency = useInstrumentFormSelector((state) => state.draft.currency);
  const maturityDate = useInstrumentFormSelector(
    (state) => state.draft.maturityDate,
  );
  const actionKind = useInstrumentFormSelector(
    (state) => state.draft.maturityActionKind,
  );
  const targetId = useInstrumentFormSelector(
    (state) => state.draft.maturityTargetInstrumentId,
  );
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.maturityTargetInstrumentId,
  );
  const { setField } = useInstrumentFormActions();

  const targetOptions = resolveMaturityTargetOptions(i18n, actionKind, {
    instruments,
    currentId: id,
    currency,
    maturityDate,
  });
  const emptyHint = getEmptyMaturityTargetsHint(
    i18n,
    actionKind,
    targetOptions.items.length,
  );

  return (
    <FormSelectField
      label={t("portfolio.form.rules.maturityTargetLabel")}
      value={targetId}
      options={targetOptions}
      placeholder={t("portfolio.form.rules.maturityTargetPlaceholder")}
      onValueChange={(nextTarget) =>
        setField("maturityTargetInstrumentId", nextTarget)
      }
      disabled={targetOptions.items.length === 0}
      description={emptyHint}
      error={error}
      triggerClassName={FORM_CARD_SURFACE_CLASS}
      className={className}
    />
  );
};

const RolloverAmountField: FC = () => {
  const t = useT();
  const rolloverAmount = useInstrumentFormSelector(
    (state) => state.draft.rolloverAmount,
  );
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.rolloverAmount,
  );
  const { setField } = useInstrumentFormActions();

  return (
    <FormTextField
      label={t("portfolio.form.rules.rolloverAmountLabel")}
      value={rolloverAmount}
      onChangeText={(text) => setField("rolloverAmount", text)}
      placeholder={t("portfolio.form.rules.rolloverAmountPlaceholder")}
      error={error}
      numeric
      keyboardType="decimal-pad"
      inputMode="decimal"
      inputClassName={cn(FORM_CARD_SURFACE_CLASS, "font-sans-semibold")}
    />
  );
};

export const MaturityRulesFields: FC = () => {
  const actionKind = useInstrumentFormSelector(
    (state) => state.draft.maturityActionKind,
  );

  return (
    <View className="gap-3">
      <View className={FORM_ROW_CLASS}>
        <MaturityActionField className={FORM_COLUMN_CLASS} />
        {actionKind !== "withdraw" && (
          <MaturityTargetField className={FORM_COLUMN_CLASS} />
        )}
      </View>
      {actionKind === "rollover" && <RolloverAmountField />}
    </View>
  );
};

const ReplenishableSwitchField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const replenishable = useInstrumentFormSelector(
    (state) => state.draft.replenishable,
  );
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.replenishable,
  );
  const { setField } = useInstrumentFormActions();

  return (
    <FormSwitchField
      label={t("portfolio.form.rules.replenishableLabel")}
      checked={replenishable}
      onCheckedChange={(checked) => setField("replenishable", checked)}
      error={error}
      className={cn(SWITCH_FIELD_CLASS, className)}
    />
  );
};

const PartialWithdrawalSwitchField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const partialWithdrawalAllowed = useInstrumentFormSelector(
    (state) => state.draft.partialWithdrawalAllowed,
  );
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.partialWithdrawalAllowed,
  );
  const { setField } = useInstrumentFormActions();

  return (
    <FormSwitchField
      label={t("portfolio.form.rules.partialWithdrawalLabel")}
      checked={partialWithdrawalAllowed}
      onCheckedChange={(checked) =>
        setField("partialWithdrawalAllowed", checked)
      }
      error={error}
      className={cn(SWITCH_FIELD_CLASS, className)}
    />
  );
};

export const CapabilitySwitchesSection: FC = () => (
  <View className="gap-2.5 pt-1 md:flex-row">
    <ReplenishableSwitchField className={FORM_COLUMN_CLASS} />
    <PartialWithdrawalSwitchField className={FORM_COLUMN_CLASS} />
  </View>
);
