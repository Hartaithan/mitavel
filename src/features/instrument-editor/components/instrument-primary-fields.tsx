import { FormDateField } from "@/features/form/components/form-date-field";
import { FormSegmentedField } from "@/features/form/components/form-segmented-field";
import { FormTextField } from "@/features/form/components/form-text-field";
import {
  FORM_COLUMN_CLASS,
  FORM_ROW_CLASS,
} from "@/features/form/utils/field-styles";
import {
  useInstrumentFormActions,
  useInstrumentFormSelector,
} from "@/features/instrument-editor/components/instrument-form-store-context";
import {
  CURRENCY_OPTIONS,
  INSTRUMENT_KIND_OPTIONS,
} from "@/features/instrument-editor/constants/instrument-form";
import {
  resolveAnchorMinDate,
  resolveMaturityMinDate,
} from "@/features/instrument-editor/utils/instrument-form-helpers";
import { isDateAfter } from "@/features/portfolio/utils/instrument-predicates";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import { useCalculationAnchorDate } from "@/hooks/use-portfolio";
import { useI18n, useT } from "@/i18n/hooks";
import { Badge } from "@/ui/badge";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import type { FC } from "react";
import { View } from "react-native";

interface FieldLayoutProps {
  readonly className?: string;
}

const useIsPlannedDraft = (): boolean => {
  const calculationAnchorDate = useCalculationAnchorDate();
  const startDate = useInstrumentFormSelector((state) => state.draft.startDate);
  return isDateAfter(startDate, calculationAnchorDate);
};

const PlannedDraftBadge: FC = () => {
  const t = useT();
  return (
    <Badge variant="primary">
      <Text className="font-sans-semibold text-xs">
        {t("portfolio.card.badges.planned")}
      </Text>
    </Badge>
  );
};

const KindSelectorField: FC = () => {
  const t = useT();
  const isPlanned = useIsPlannedDraft();
  const { changeKind } = useInstrumentFormActions();
  const kind = useInstrumentFormSelector((state) => state.draft.kind);

  return (
    <FormSegmentedField
      label={t("portfolio.form.kind.label")}
      value={kind}
      options={INSTRUMENT_KIND_OPTIONS}
      onValueChange={changeKind}
      headerRight={isPlanned ? <PlannedDraftBadge /> : undefined}
    />
  );
};

const NameField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const name = useInstrumentFormSelector((state) => state.draft.name);
  const error = useInstrumentFormSelector((state) => state.fieldErrors.name);
  const { setField } = useInstrumentFormActions();

  return (
    <FormTextField
      label={t("portfolio.form.nameLabel")}
      value={name}
      onChangeText={(text) => setField("name", text)}
      placeholder={t("portfolio.form.namePlaceholder")}
      error={error}
      className={className}
    />
  );
};

const CurrencyField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const currency = useInstrumentFormSelector((state) => state.draft.currency);
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.currency,
  );
  const { setField } = useInstrumentFormActions();

  return (
    <FormSegmentedField
      label={t("portfolio.form.currencyLabel")}
      value={currency}
      options={CURRENCY_OPTIONS}
      onValueChange={(nextCurrency) => setField("currency", nextCurrency)}
      error={error}
      className={className}
    />
  );
};

const BalanceField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const isPlanned = useIsPlannedDraft();
  const { setField } = useInstrumentFormActions();
  const balance = useInstrumentFormSelector((state) => state.draft.balance);
  const currency = useInstrumentFormSelector((state) => state.draft.currency);
  const error = useInstrumentFormSelector((state) => state.fieldErrors.balance);

  const labelKey = isPlanned
    ? "portfolio.form.plannedBalanceLabel"
    : "portfolio.form.balanceLabel";

  return (
    <FormTextField
      label={t(labelKey, { currency })}
      value={balance}
      onChangeText={(text) => setField("balance", text)}
      placeholder={t("portfolio.form.balancePlaceholder")}
      error={error}
      numeric
      keyboardType="decimal-pad"
      inputMode="decimal"
      className={className}
    />
  );
};

const AnnualRateField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const annualRate = useInstrumentFormSelector(
    (state) => state.draft.annualRate,
  );
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.annualRate,
  );
  const { setField } = useInstrumentFormActions();

  return (
    <FormTextField
      label={t("portfolio.form.rateLabel")}
      value={annualRate}
      onChangeText={(text) => setField("annualRate", text)}
      placeholder={t("portfolio.form.ratePlaceholder")}
      error={error}
      numeric
      keyboardType="decimal-pad"
      inputMode="decimal"
      className={className}
    />
  );
};

const StartDateField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const { changeStartDate } = useInstrumentFormActions();
  const startDate = useInstrumentFormSelector((state) => state.draft.startDate);
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.startDate,
  );

  return (
    <FormDateField
      label={t("portfolio.form.startDateLabel")}
      value={startDate}
      onChange={changeStartDate}
      error={error}
      className={className}
    />
  );
};

const MaturityDateField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const { setField } = useInstrumentFormActions();
  const startDate = useInstrumentFormSelector((state) => state.draft.startDate);
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.maturityDate,
  );
  const maturityDate = useInstrumentFormSelector(
    (state) => state.draft.maturityDate,
  );

  return (
    <FormDateField
      label={t("portfolio.form.maturityDateLabel")}
      value={maturityDate}
      onChange={(date) => setField("maturityDate", date)}
      minDate={resolveMaturityMinDate(startDate)}
      error={error}
      className={className}
    />
  );
};

const MaturityOrPerpetualSection: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const kind = useInstrumentFormSelector((state) => state.draft.kind);

  if (kind === "term_deposit") {
    return <MaturityDateField className={className} />;
  }

  return (
    <Text
      className={cn(
        "text-xs leading-4.5 text-muted-foreground md:self-end md:pb-2.5",
        className,
      )}
    >
      {t("portfolio.form.savingsPerpetualNote")}
    </Text>
  );
};

const BalanceAnchorDateField: FC = () => {
  const { t, formatters } = useI18n();
  const isPlanned = useIsPlannedDraft();
  const { setField } = useInstrumentFormActions();
  const calculationAnchorDate = useCalculationAnchorDate();
  const startDate = useInstrumentFormSelector((state) => state.draft.startDate);
  const balanceAnchorDate = useInstrumentFormSelector(
    (state) => state.draft.balanceAnchorDate,
  );
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.balanceAnchorDate,
  );

  const minDate = isPlanned
    ? undefined
    : resolveAnchorMinDate(startDate, calculationAnchorDate);
  const maxDate = isPlanned ? undefined : calculationAnchorDate;
  const formattedStartDate = isValidCalendarDate(startDate)
    ? formatters.formatCalendarDate(startDate)
    : startDate;
  const description = isPlanned
    ? t("portfolio.form.plannedAnchorHint", { date: formattedStartDate })
    : undefined;

  return (
    <FormDateField
      label={t("portfolio.form.balanceAnchorDateLabel")}
      value={balanceAnchorDate}
      onChange={(date) => setField("balanceAnchorDate", date)}
      minDate={minDate}
      maxDate={maxDate}
      disabled={isPlanned}
      description={description}
      error={error}
    />
  );
};

export const InstrumentPrimaryFields: FC = () => (
  <View className="gap-4">
    <KindSelectorField />
    <View className={FORM_ROW_CLASS}>
      <NameField className="md:min-w-0 md:flex-2" />
      <CurrencyField className={FORM_COLUMN_CLASS} />
    </View>
    <View className="flex-row items-start gap-3">
      <BalanceField className="min-w-0 flex-1" />
      <AnnualRateField className="min-w-0 flex-1" />
    </View>
    <View className={FORM_ROW_CLASS}>
      <StartDateField className={FORM_COLUMN_CLASS} />
      <MaturityOrPerpetualSection className={FORM_COLUMN_CLASS} />
    </View>
    <BalanceAnchorDateField />
  </View>
);
