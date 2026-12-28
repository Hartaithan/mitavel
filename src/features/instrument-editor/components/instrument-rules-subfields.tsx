import { FormSelectField } from "@/features/form/components/form-select-field";
import { FormSwitchField } from "@/features/form/components/form-switch-field";
import { FormTextField } from "@/features/form/components/form-text-field";
import type { SelectOptionCollection } from "@/features/form/models/select";
import { FORM_COLUMN_CLASS } from "@/features/form/utils/field-styles";
import { createSelectOptions } from "@/features/form/utils/select-options";
import {
  useInstrumentFormActions,
  useInstrumentFormSelector,
  useInstrumentFormShallowSelector,
} from "@/features/instrument-editor/components/instrument-form-store-context";
import { MATURITY_ACTION_OPTIONS } from "@/features/instrument-editor/constants/instrument-form";
import type { GetCompatibleMaturityTargetsParams } from "@/features/instrument-editor/models/instrument-form";
import {
  buildTargetInstrumentOptions,
  formatInstrumentMaturitySummary,
} from "@/features/instrument-editor/utils/instrument-form-helpers";
import {
  getCompatibleMaturityTransferTargets,
  getCompatibleRolloverTargets,
} from "@/features/instrument-editor/utils/instrument-form-targets";
import type { InstrumentId } from "@/features/projection-engine/models/instrument";
import type { MaturityActionKind } from "@/features/projection-engine/models/maturity";
import { useInstruments } from "@/hooks/use-portfolio";
import { useI18n, useT } from "@/i18n/hooks";
import type { I18n } from "@/i18n/models/i18n";
import { Text } from "@/ui/text";
import type { FC } from "react";
import { View } from "react-native";

interface FieldLayoutProps {
  readonly className?: string;
}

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

const MaturitySummaryHeader: FC = () => {
  const i18n = useI18n();
  const { t } = i18n;
  const instruments = useInstruments();
  const summarySlice = useInstrumentFormShallowSelector((state) => ({
    maturityDate: state.draft.maturityDate,
    maturityActionKind: state.draft.maturityActionKind,
    maturityTargetInstrumentId: state.draft.maturityTargetInstrumentId,
  }));

  return (
    <View className="gap-1">
      <Text className="font-sans-semibold text-sm leading-5 text-foreground">
        {t("portfolio.form.rules.maturitySectionTitle")}
      </Text>
      <Text className="text-xs leading-4 text-muted-foreground tabular-nums">
        {formatInstrumentMaturitySummary(i18n, summarySlice, instruments)}
      </Text>
    </View>
  );
};

const MaturityActionField: FC = () => {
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
    />
  );
};

const MaturityTargetField: FC = () => {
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
  const label =
    actionKind === "rollover"
      ? t("portfolio.form.rules.maturityRolloverTargetLabel")
      : t("portfolio.form.rules.maturityTargetLabel");

  return (
    <FormSelectField
      label={label}
      value={targetId}
      options={targetOptions}
      placeholder={t("portfolio.form.rules.maturityTargetPlaceholder")}
      onValueChange={(nextTarget) =>
        setField("maturityTargetInstrumentId", nextTarget)
      }
      disabled={targetOptions.items.length === 0}
      description={emptyHint}
      error={error}
    />
  );
};

const RolloverAmountField: FC = () => {
  const t = useT();
  const currency = useInstrumentFormSelector((state) => state.draft.currency);
  const rolloverAmount = useInstrumentFormSelector(
    (state) => state.draft.rolloverAmount,
  );
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.rolloverAmount,
  );
  const { setField } = useInstrumentFormActions();

  return (
    <FormTextField
      label={t("portfolio.form.rules.rolloverAmountLabel", { currency })}
      value={rolloverAmount}
      onChangeText={(text) => setField("rolloverAmount", text)}
      placeholder={t("portfolio.form.rules.rolloverAmountPlaceholder")}
      error={error}
      numeric
      keyboardType="decimal-pad"
      inputMode="decimal"
    />
  );
};

export const InstrumentMaturitySection: FC = () => {
  const kind = useInstrumentFormSelector((state) => state.draft.kind);
  const actionKind = useInstrumentFormSelector(
    (state) => state.draft.maturityActionKind,
  );

  if (kind !== "term_deposit") return null;

  return (
    <View className="gap-3 border-t border-border-subtle pt-4">
      <MaturitySummaryHeader />
      <MaturityActionField />
      {actionKind !== "withdraw" && <MaturityTargetField />}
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
      className={className}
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
      className={className}
    />
  );
};

export const CapabilitySwitchesSection: FC = () => (
  <View className="gap-3 md:flex-row">
    <ReplenishableSwitchField className={FORM_COLUMN_CLASS} />
    <PartialWithdrawalSwitchField className={FORM_COLUMN_CLASS} />
  </View>
);
