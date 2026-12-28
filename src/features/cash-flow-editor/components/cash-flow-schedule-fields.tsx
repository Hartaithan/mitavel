import {
  useCashFlowFormActions,
  useCashFlowFormStore,
} from "@/features/cash-flow-editor/components/cash-flow-form-store-context";
import {
  CADENCE_OPTIONS,
  SCHEDULE_KIND_OPTIONS,
} from "@/features/cash-flow-editor/constants/cash-flow-form";
import { isMonthBasedCadence } from "@/features/cash-flow-editor/utils/cash-flow-form";
import { FormDateField } from "@/features/form/components/form-date-field";
import { FormSegmentedField } from "@/features/form/components/form-segmented-field";
import { FormSelectField } from "@/features/form/components/form-select-field";
import { FormTextField } from "@/features/form/components/form-text-field";
import {
  FORM_COLUMN_CLASS,
  FORM_ROW_CLASS,
  FORM_SECONDARY_BUTTON_CLASS,
} from "@/features/form/utils/field-styles";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import { useT } from "@/i18n/hooks";
import { Button } from "@/ui/button";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import type { FC } from "react";
import { View } from "react-native";

interface FieldLayoutProps {
  readonly className?: string;
}

const ScheduleKindField: FC = () => {
  const t = useT();
  const scheduleKind = useCashFlowFormStore(
    (state) => state.draft.scheduleKind,
  );
  const { changeScheduleKind } = useCashFlowFormActions();

  return (
    <FormSegmentedField
      label={t("cashFlows.scheduleKind.label")}
      value={scheduleKind}
      options={SCHEDULE_KIND_OPTIONS}
      onValueChange={changeScheduleKind}
    />
  );
};

const OneOffDateField: FC = () => {
  const t = useT();
  const date = useCashFlowFormStore((state) => state.draft.date);
  const error = useCashFlowFormStore((state) => state.fieldErrors.date);
  const { setField } = useCashFlowFormActions();

  return (
    <FormDateField
      label={t("cashFlows.form.dateLabel")}
      value={date}
      onChange={(nextDate) => setField("date", nextDate)}
      error={error}
    />
  );
};

const CadenceField: FC = () => {
  const t = useT();
  const cadence = useCashFlowFormStore((state) => state.draft.cadence);
  const error = useCashFlowFormStore((state) => state.fieldErrors.cadence);
  const { changeCadence } = useCashFlowFormActions();

  return (
    <FormSelectField
      label={t("cashFlows.cadence.label")}
      value={cadence}
      options={CADENCE_OPTIONS}
      placeholder={t("cashFlows.cadence.label")}
      onValueChange={changeCadence}
      error={error}
    />
  );
};

const StartDateField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const startDate = useCashFlowFormStore((state) => state.draft.startDate);
  const error = useCashFlowFormStore((state) => state.fieldErrors.startDate);
  const { setField } = useCashFlowFormActions();

  return (
    <FormDateField
      label={t("cashFlows.form.startDateLabel")}
      value={startDate}
      onChange={(nextDate) => setField("startDate", nextDate)}
      error={error}
      className={className}
    />
  );
};

const EndDateField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const startDate = useCashFlowFormStore((state) => state.draft.startDate);
  const endDate = useCashFlowFormStore((state) => state.draft.endDate);
  const error = useCashFlowFormStore((state) => state.fieldErrors.endDate);
  const { setField, clearEndDate } = useCashFlowFormActions();

  const minDate = isValidCalendarDate(startDate) ? startDate : undefined;
  const hasEndDate = endDate.trim().length > 0;

  return (
    <View className={cn("flex-row items-start gap-2", className)}>
      <FormDateField
        label={t("cashFlows.form.endDateLabel")}
        value={endDate}
        onChange={(nextDate) => setField("endDate", nextDate)}
        minDate={minDate}
        error={error}
        className="min-w-0 flex-1"
      />
      {hasEndDate && (
        <Button
          variant="secondary"
          onPress={clearEndDate}
          accessibilityLabel={t("cashFlows.form.clearEndDate")}
          className={cn(
            FORM_SECONDARY_BUTTON_CLASS,
            "mt-6 min-w-11 shrink-0 px-3",
          )}
        >
          <Text>{t("cashFlows.form.clearEndDate")}</Text>
        </Button>
      )}
    </View>
  );
};

const DayOfMonthField: FC = () => {
  const t = useT();
  const cadence = useCashFlowFormStore((state) => state.draft.cadence);
  const dayOfMonth = useCashFlowFormStore((state) => state.draft.dayOfMonth);
  const error = useCashFlowFormStore((state) => state.fieldErrors.dayOfMonth);
  const { setField } = useCashFlowFormActions();

  if (!isMonthBasedCadence(cadence)) return null;

  return (
    <FormTextField
      label={t("cashFlows.form.dayOfMonthLabel")}
      value={dayOfMonth}
      onChangeText={(text) => setField("dayOfMonth", text)}
      placeholder={t("cashFlows.form.dayOfMonthPlaceholder")}
      description={t("cashFlows.form.dayOfMonthHelper")}
      error={error}
      numeric
      keyboardType="number-pad"
      inputMode="numeric"
      maxLength={2}
    />
  );
};

export const CashFlowScheduleFields: FC = () => {
  const scheduleKind = useCashFlowFormStore(
    (state) => state.draft.scheduleKind,
  );

  return (
    <View className="gap-4">
      <ScheduleKindField />
      {scheduleKind === "one_off" && <OneOffDateField />}
      {scheduleKind === "recurring" && (
        <View className="gap-4">
          <CadenceField />
          <View className={FORM_ROW_CLASS}>
            <StartDateField className={FORM_COLUMN_CLASS} />
            <EndDateField className={FORM_COLUMN_CLASS} />
          </View>
          <DayOfMonthField />
        </View>
      )}
    </View>
  );
};
