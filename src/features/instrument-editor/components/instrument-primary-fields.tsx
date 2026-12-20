import { FormDateField } from "@/features/form/components/form-date-field";
import { FormSelectField } from "@/features/form/components/form-select-field";
import { FormTextField } from "@/features/form/components/form-text-field";
import {
  useInstrumentFormActions,
  useInstrumentFormSelector,
} from "@/features/instrument-editor/components/instrument-form-store-context";
import {
  buildCurrencyOptions,
  buildInstrumentKindOptions,
  resolveAnchorMinDate,
  resolveMaturityMinDate,
} from "@/features/instrument-editor/utils/instrument-form-helpers";
import { isDateAfter } from "@/features/portfolio/utils/instrument-predicates";
import { useCalculationAnchorDate } from "@/hooks/use-portfolio";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useT } from "@/i18n/hooks";
import { Badge } from "@/ui/badge";
import { Label } from "@/ui/label";
import { SegmentedControl, SegmentedControlItem } from "@/ui/segmented-control";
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

const KindSelectorField: FC = () => {
  const t = useT();
  const isPlanned = useIsPlannedDraft();
  const { changeKind } = useInstrumentFormActions();
  const kind = useInstrumentFormSelector((state) => state.draft.kind);

  const kindOptions = buildInstrumentKindOptions(t);

  const handleKindSelect = (nextValue: string): void => {
    const selected = kindOptions.getSelected(nextValue);
    if (selected !== undefined) changeKind(selected.value);
  };

  return (
    <View className="gap-1.5">
      <View className="flex-row items-center justify-between gap-2">
        <Label className="text-xs text-muted-foreground">
          {t("portfolio.form.kind.label")}
        </Label>
        {isPlanned && (
          <Badge variant="primary">
            <Text className="font-sans-semibold text-[10px]">
              {t("portfolio.card.badges.planned")}
            </Text>
          </Badge>
        )}
      </View>
      <SegmentedControl value={kind} onValueChange={handleKindSelect}>
        {kindOptions.items.map((option) => (
          <SegmentedControlItem key={option.value} value={option.value}>
            <Text>{option.label}</Text>
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
    </View>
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
    <FormSelectField
      label={t("portfolio.form.currencyLabel")}
      value={currency}
      options={buildCurrencyOptions(t)}
      placeholder={t("portfolio.form.currencyLabel")}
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

export const InstrumentPrimaryFields: FC = () => {
  const { isMobile } = useViewportLayout();
  const rowClassName = cn("gap-3", !isMobile && "flex-row items-start");
  const nameClassName = isMobile ? undefined : "min-w-0 flex-3";
  const currencyClassName = isMobile ? undefined : "min-w-0 flex-2";
  const splitColumnClassName = isMobile ? undefined : "min-w-0 flex-1";

  return (
    <View className="gap-4">
      <KindSelectorField />
      <View className={rowClassName}>
        <NameField className={nameClassName} />
        <CurrencyField className={currencyClassName} />
      </View>
      <View className={rowClassName}>
        <BalanceField className={splitColumnClassName} />
        <AnnualRateField className={splitColumnClassName} />
      </View>
      <StartDateField />
      <MaturityOrPerpetualSection />
      <BalanceAnchorDateField />
    </View>
  );
};
