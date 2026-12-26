import {
  useCashFlowFormActions,
  useCashFlowFormStore,
} from "@/features/cash-flow-editor/components/cash-flow-form-store-context";
import { CashFlowScheduleFields } from "@/features/cash-flow-editor/components/cash-flow-schedule-fields";
import {
  DIRECTION_OPTION_KEYS,
  NO_COMPATIBLE_TARGETS_KEYS,
  TARGET_ISSUE_BANNER_KEYS,
} from "@/features/cash-flow-editor/constants/cash-flow-form";
import type {
  CashFlowFormError,
  CashFlowTargetIssueKind,
} from "@/features/cash-flow-editor/models/cash-flow-form";
import {
  evaluateCashFlowTarget,
  getEligibleCashFlowTargets,
} from "@/features/cash-flow-editor/utils/cash-flow-targets";
import { FormErrorMessage } from "@/features/form/components/form-error-message";
import { FormSelectField } from "@/features/form/components/form-select-field";
import { FormTextField } from "@/features/form/components/form-text-field";
import { FORM_LABEL_CLASS } from "@/features/form/utils/field-styles";
import {
  buildOptionsFromKeyMap,
  createSelectOptions,
  translateStaticKey,
} from "@/features/form/utils/select-options";
import { getInstrumentDisplayName } from "@/features/portfolio/utils/instrument-labels";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowDirection } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import {
  useCalculationAnchorDate,
  useInstruments,
} from "@/hooks/use-portfolio";
import { useT } from "@/i18n/hooks";
import type { Translator } from "@/i18n/models/translation";
import {
  Banner,
  BannerContent,
  BannerDescription,
  BannerIcon,
} from "@/ui/banner";
import { FormField, FormFieldControl, FormFieldLabel } from "@/ui/form-field";
import { SegmentedControl, SegmentedControlItem } from "@/ui/segmented-control";
import { Text } from "@/ui/text";
import type { FC } from "react";
import { View } from "react-native";

const useSelectedTargetInstrument = (): ProjectionInstrument | undefined => {
  const instruments = useInstruments();
  const targetInstrumentId = useCashFlowFormStore(
    (state) => state.draft.targetInstrumentId,
  );
  return instruments.find((item) => item.id === targetInstrumentId);
};

const getFormErrorKey = (error: CashFlowFormError): string => {
  if (error.params === undefined) return error.key;
  const serializedParams = Object.entries(error.params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${String(value)}`)
    .join("&");
  return `${error.key}:${serializedParams}`;
};

const FormErrorsBanner: FC = () => {
  const formErrors = useCashFlowFormStore((state) => state.formErrors);

  if (formErrors.length === 0) return null;

  return (
    <Banner variant="negative">
      <BannerIcon />
      <BannerContent>
        {formErrors.map((error, index) => (
          <BannerDescription key={`${getFormErrorKey(error)}-${index}`}>
            <FormErrorMessage error={error} />
          </BannerDescription>
        ))}
      </BannerContent>
    </Banner>
  );
};

const DirectionField: FC = () => {
  const t = useT();
  const instruments = useInstruments();
  const direction = useCashFlowFormStore((state) => state.draft.direction);
  const { changeDirection } = useCashFlowFormActions();

  const directionOptions = buildOptionsFromKeyMap(DIRECTION_OPTION_KEYS, t);

  const handleDirectionSelect = (nextValue: string): void => {
    const selected = directionOptions.getSelected(nextValue);
    if (selected !== undefined) changeDirection(selected.value, instruments);
  };

  return (
    <FormField>
      <FormFieldLabel className={FORM_LABEL_CLASS}>
        {t("cashFlows.form.directionLabel")}
      </FormFieldLabel>
      <FormFieldControl>
        <SegmentedControl
          value={direction}
          onValueChange={handleDirectionSelect}
        >
          {directionOptions.items.map((option) => (
            <SegmentedControlItem key={option.value} value={option.value}>
              <Text>{option.label}</Text>
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </FormFieldControl>
    </FormField>
  );
};

const RuleNameField: FC = () => {
  const t = useT();
  const name = useCashFlowFormStore((state) => state.draft.name);
  const error = useCashFlowFormStore((state) => state.fieldErrors.name);
  const { setField } = useCashFlowFormActions();

  return (
    <FormTextField
      label={t("cashFlows.form.nameLabel")}
      value={name}
      onChangeText={(text) => setField("name", text)}
      placeholder={t("cashFlows.form.namePlaceholder")}
      error={error}
    />
  );
};

interface TargetNoticesProps {
  readonly direction: CashFlowDirection;
  readonly noEligibleTargets: boolean;
  readonly targetCleared: boolean;
  readonly existingTargetIssue: CashFlowTargetIssueKind | null;
}

const TargetNotices: FC<TargetNoticesProps> = ({
  direction,
  noEligibleTargets,
  targetCleared,
  existingTargetIssue,
}) => {
  const t = useT();
  const noEligibleKey = NO_COMPATIBLE_TARGETS_KEYS[direction];

  return (
    <>
      {existingTargetIssue !== null && (
        <Banner variant="warning">
          <BannerIcon />
          <BannerContent>
            <BannerDescription>
              {translateStaticKey(
                t,
                TARGET_ISSUE_BANNER_KEYS[existingTargetIssue],
              )}
            </BannerDescription>
          </BannerContent>
        </Banner>
      )}
      {noEligibleTargets && (
        <Banner variant="warning">
          <BannerIcon />
          <BannerContent>
            <BannerDescription>
              {translateStaticKey(t, noEligibleKey)}
            </BannerDescription>
          </BannerContent>
        </Banner>
      )}
      {!noEligibleTargets && targetCleared && (
        <Banner variant="info">
          <BannerIcon />
          <BannerContent>
            <BannerDescription>
              {t("cashFlows.form.targetClearedNotice")}
            </BannerDescription>
          </BannerContent>
        </Banner>
      )}
    </>
  );
};

interface ResolveExistingTargetIssueParams {
  readonly isEdit: boolean;
  readonly targetInstrumentId: string;
  readonly targetCleared: boolean;
  readonly hasError: boolean;
  readonly selectedInstrument: ProjectionInstrument | undefined;
  readonly direction: CashFlowDirection;
  readonly calculationAnchorDate: CalendarDate;
}

const resolveExistingTargetIssue = ({
  isEdit,
  targetInstrumentId,
  targetCleared,
  hasError,
  selectedInstrument,
  direction,
  calculationAnchorDate,
}: ResolveExistingTargetIssueParams): CashFlowTargetIssueKind | null => {
  if (!isEdit || targetInstrumentId === "" || targetCleared || hasError) {
    return null;
  }
  return evaluateCashFlowTarget(
    selectedInstrument,
    direction,
    calculationAnchorDate,
  );
};

const TargetInstrumentField: FC = () => {
  const t = useT();
  const instruments = useInstruments();
  const calculationAnchorDate = useCalculationAnchorDate();
  const isEdit = useCashFlowFormStore((state) => state.isEdit);
  const direction = useCashFlowFormStore((state) => state.draft.direction);
  const targetInstrumentId = useCashFlowFormStore(
    (state) => state.draft.targetInstrumentId,
  );
  const targetCleared = useCashFlowFormStore(
    (state) => state.targetClearedOnDirectionChange,
  );
  const error = useCashFlowFormStore(
    (state) => state.fieldErrors.targetInstrumentId,
  );
  const { setField } = useCashFlowFormActions();

  const eligibleTargets = getEligibleCashFlowTargets({
    instruments,
    direction,
    calculationAnchorDate,
  });
  const targetOptions = createSelectOptions(
    eligibleTargets.map((item) => ({
      value: item.id,
      label: `${getInstrumentDisplayName(item, t)} (${item.currency})`,
    })),
  );

  const selectedInstrument = useSelectedTargetInstrument();
  const existingTargetIssue = resolveExistingTargetIssue({
    isEdit,
    targetInstrumentId,
    targetCleared,
    hasError: error !== undefined,
    selectedInstrument,
    direction,
    calculationAnchorDate,
  });

  return (
    <View className="gap-2">
      <FormSelectField
        label={t("cashFlows.form.targetLabel")}
        value={targetInstrumentId}
        options={targetOptions}
        placeholder={t("cashFlows.form.targetPlaceholder")}
        onValueChange={(nextId) => setField("targetInstrumentId", nextId)}
        disabled={eligibleTargets.length === 0}
        error={error}
      />
      <TargetNotices
        direction={direction}
        noEligibleTargets={eligibleTargets.length === 0}
        targetCleared={targetCleared}
        existingTargetIssue={existingTargetIssue}
      />
    </View>
  );
};

const resolveAmountLabel = (
  selectedTarget: ProjectionInstrument | undefined,
  t: Translator,
): string => {
  if (selectedTarget === undefined) return t("cashFlows.form.amountLabel");
  return t("cashFlows.form.amountLabelWithCurrency", {
    currency: selectedTarget.currency,
  });
};

const AmountField: FC = () => {
  const t = useT();
  const amount = useCashFlowFormStore((state) => state.draft.amount);
  const error = useCashFlowFormStore((state) => state.fieldErrors.amount);
  const { setField } = useCashFlowFormActions();

  const selectedTarget = useSelectedTargetInstrument();

  return (
    <FormTextField
      label={resolveAmountLabel(selectedTarget, t)}
      value={amount}
      onChangeText={(text) => setField("amount", text)}
      placeholder={t("cashFlows.form.amountPlaceholder")}
      error={error}
      numeric
      keyboardType="decimal-pad"
      inputMode="decimal"
      inputClassName="font-sans-semibold"
    />
  );
};

export const CashFlowFormFields: FC = () => (
  <View className="gap-4">
    <FormErrorsBanner />
    <DirectionField />
    <RuleNameField />
    <TargetInstrumentField />
    <AmountField />
    <CashFlowScheduleFields />
  </View>
);
