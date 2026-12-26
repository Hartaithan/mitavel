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
import { useCalculationAnchorDate } from "@/hooks/use-portfolio";
import { useT } from "@/i18n/hooks";
import { Badge } from "@/ui/badge";
import { Text } from "@/ui/text";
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
      <Text className="font-sans-semibold text-[10px]">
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
      controlClassName="h-11 md:h-10"
      itemClassName="h-full min-h-0 px-2 py-0"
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
      inputClassName="font-sans-semibold"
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
      inputClassName="font-sans-semibold"
      className={className}
    />
  );
};

const StartDateField: FC = () => {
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
    />
  );
};

const MaturityDateField: FC = () => {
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
    />
  );
};

const MaturityOrPerpetualSection: FC = () => {
  const t = useT();
  const kind = useInstrumentFormSelector((state) => state.draft.kind);

  if (kind === "term_deposit") return <MaturityDateField />;

  return (
    <View className="rounded-xl border border-border/60 bg-surface-inset/70 px-3 py-2.5">
      <Text className="text-xs leading-4 text-muted-foreground">
        {t("portfolio.form.savingsPerpetualNote")}
      </Text>
    </View>
  );
};

const BalanceAnchorDateField: FC = () => {
  const t = useT();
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
  const description = isPlanned
    ? t("portfolio.form.plannedAnchorHint")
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
    <BalanceAnchorDateField />
    <StartDateField />
    <MaturityOrPerpetualSection />
  </View>
);
