import {
  useCashFlowFormActions,
  useCashFlowFormStore,
} from "@/features/cash-flow-editor/components/cash-flow-form-store-context";
import {
  CADENCE_OPTION_KEYS,
  SCHEDULE_KIND_OPTION_KEYS,
} from "@/features/cash-flow-editor/constants/cash-flow-form";
import { isMonthBasedCadence } from "@/features/cash-flow-editor/utils/cash-flow-form";
import { FormDateField } from "@/features/form/components/form-date-field";
import { FormSelectField } from "@/features/form/components/form-select-field";
import { FormTextField } from "@/features/form/components/form-text-field";
import { FORM_LABEL_CLASS } from "@/features/form/utils/field-styles";
import { createStaticSelectOptions } from "@/features/form/utils/select-options";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import { useT } from "@/i18n/hooks";
import { Button } from "@/ui/button";
import { FormField, FormFieldControl, FormFieldLabel } from "@/ui/form-field";
import { SegmentedControl, SegmentedControlItem } from "@/ui/segmented-control";
import { Text } from "@/ui/text";
import type { FC } from "react";
import { View } from "react-native";

const SCHEDULE_KIND_OPTIONS = createStaticSelectOptions(
  SCHEDULE_KIND_OPTION_KEYS,
);
const CADENCE_OPTIONS = createStaticSelectOptions(CADENCE_OPTION_KEYS);

const ScheduleKindField: FC = () => {
  const t = useT();
  const scheduleKind = useCashFlowFormStore(
    (state) => state.draft.scheduleKind,
  );
  const { changeScheduleKind } = useCashFlowFormActions();

  const handleScheduleKindSelect = (nextValue: string): void => {
    const selected = SCHEDULE_KIND_OPTIONS.getSelected(nextValue);
    if (selected !== undefined) changeScheduleKind(selected.value);
  };

  return (
    <FormField>
      <FormFieldLabel className={FORM_LABEL_CLASS}>
        {t("cashFlows.scheduleKind.label")}
      </FormFieldLabel>
      <FormFieldControl>
        <SegmentedControl
          value={scheduleKind}
          onValueChange={handleScheduleKindSelect}
        >
          {SCHEDULE_KIND_OPTIONS.items.map((option) => (
            <SegmentedControlItem key={option.value} value={option.value}>
              <Text>{t(option.labelKey)}</Text>
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </FormFieldControl>
    </FormField>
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

const StartDateField: FC = () => {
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
    />
  );
};

const EndDateField: FC = () => {
  const t = useT();
  const startDate = useCashFlowFormStore((state) => state.draft.startDate);
  const endDate = useCashFlowFormStore((state) => state.draft.endDate);
  const error = useCashFlowFormStore((state) => state.fieldErrors.endDate);
  const { setField, clearEndDate } = useCashFlowFormActions();

  const minDate = isValidCalendarDate(startDate) ? startDate : undefined;
  const hasEndDate = endDate.trim().length > 0;

  return (
    <View className="flex-row items-start gap-2">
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
          className="mt-5.5 min-h-11 min-w-11 shrink-0 rounded-xl border border-border px-3 md:h-10"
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
          <StartDateField />
          <EndDateField />
          <DayOfMonthField />
        </View>
      )}
    </View>
  );
};
