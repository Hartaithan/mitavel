import { FormSelectField } from "@/features/form/components/form-select-field";
import { FormTextField } from "@/features/form/components/form-text-field";
import {
  FORM_CARD_SURFACE_CLASS,
  getFormColumnClassName,
  getFormRowClassName,
} from "@/features/form/utils/field-styles";
import {
  useInstrumentFormActions,
  useInstrumentFormSelector,
  useInstrumentFormShallowSelector,
} from "@/features/instrument-editor/components/instrument-form-store-context";
import {
  CapabilitySwitchesSection,
  MaturityRulesFields,
} from "@/features/instrument-editor/components/instrument-rules-subfields";
import {
  buildAccrualBasisOptions,
  buildInterestRoutingOptions,
  buildPayoutScheduleOptions,
  buildRulesSummary,
  buildTargetInstrumentOptions,
} from "@/features/instrument-editor/utils/instrument-form-helpers";
import { getCompatibleRoutingTargets } from "@/features/instrument-editor/utils/instrument-form-targets";
import { useInstruments } from "@/hooks/use-portfolio";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useT } from "@/i18n/hooks";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/ui/collapsible";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

interface FieldLayoutProps {
  readonly className?: string;
}

const RulesSummaryText: FC = () => {
  const t = useT();
  const instruments = useInstruments();
  const summarySlice = useInstrumentFormShallowSelector((state) => ({
    kind: state.draft.kind,
    payoutScheduleKind: state.draft.payoutScheduleKind,
    payoutDay: state.draft.payoutDay,
    accrualBasis: state.draft.accrualBasis,
    interestRoutingKind: state.draft.interestRoutingKind,
    routingTargetInstrumentId: state.draft.routingTargetInstrumentId,
    replenishable: state.draft.replenishable,
  }));

  return (
    <Text
      numberOfLines={1}
      className="mt-0.5 text-[11px] text-muted-foreground"
    >
      {buildRulesSummary(summarySlice, instruments, t)}
    </Text>
  );
};

const AccrualBasisField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const accrualBasis = useInstrumentFormSelector(
    (state) => state.draft.accrualBasis,
  );
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.accrualBasis,
  );
  const { changeAccrualBasis } = useInstrumentFormActions();

  const description =
    accrualBasis === "min_monthly_balance"
      ? t("portfolio.form.rules.minMonthlyBalanceNote")
      : undefined;

  return (
    <FormSelectField
      label={t("portfolio.form.rules.accrualBasisLabel")}
      value={accrualBasis}
      options={buildAccrualBasisOptions(t)}
      placeholder={t("portfolio.form.rules.accrualBasisLabel")}
      onValueChange={changeAccrualBasis}
      description={description}
      error={error}
      triggerClassName={FORM_CARD_SURFACE_CLASS}
      className={className}
    />
  );
};

const PayoutScheduleField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const kind = useInstrumentFormSelector((state) => state.draft.kind);
  const accrualBasis = useInstrumentFormSelector(
    (state) => state.draft.accrualBasis,
  );
  const payoutScheduleKind = useInstrumentFormSelector(
    (state) => state.draft.payoutScheduleKind,
  );
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.payoutScheduleKind,
  );
  const { setField } = useInstrumentFormActions();

  const isMinMonthlyBalance =
    kind === "savings_account" && accrualBasis === "min_monthly_balance";

  return (
    <FormSelectField
      label={t("portfolio.form.rules.payoutScheduleLabel")}
      value={payoutScheduleKind}
      options={buildPayoutScheduleOptions(kind, t)}
      placeholder={t("portfolio.form.rules.payoutScheduleLabel")}
      onValueChange={(nextKind) => setField("payoutScheduleKind", nextKind)}
      disabled={isMinMonthlyBalance}
      error={error}
      triggerClassName={FORM_CARD_SURFACE_CLASS}
      className={className}
    />
  );
};

const PayoutDayField: FC = () => {
  const t = useT();
  const payoutDay = useInstrumentFormSelector((state) => state.draft.payoutDay);
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.payoutDay,
  );
  const { setField } = useInstrumentFormActions();

  return (
    <FormTextField
      label={t("portfolio.form.rules.payoutDayLabel")}
      value={payoutDay}
      onChangeText={(text) => setField("payoutDay", text)}
      placeholder={t("portfolio.form.rules.payoutDayPlaceholder")}
      error={error}
      numeric
      keyboardType="number-pad"
      inputMode="numeric"
      inputClassName={cn(FORM_CARD_SURFACE_CLASS, "font-sans-semibold")}
    />
  );
};

const InterestRoutingField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const interestRoutingKind = useInstrumentFormSelector(
    (state) => state.draft.interestRoutingKind,
  );
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.interestRoutingKind,
  );
  const { setField } = useInstrumentFormActions();

  return (
    <FormSelectField
      label={t("portfolio.form.rules.interestRoutingLabel")}
      value={interestRoutingKind}
      options={buildInterestRoutingOptions(t)}
      placeholder={t("portfolio.form.rules.interestRoutingLabel")}
      onValueChange={(nextKind) => setField("interestRoutingKind", nextKind)}
      error={error}
      triggerClassName={FORM_CARD_SURFACE_CLASS}
      className={className}
    />
  );
};

const RoutingTargetField: FC<FieldLayoutProps> = ({ className }) => {
  const t = useT();
  const instruments = useInstruments();
  const id = useInstrumentFormSelector((state) => state.id);
  const currency = useInstrumentFormSelector((state) => state.draft.currency);
  const targetId = useInstrumentFormSelector(
    (state) => state.draft.routingTargetInstrumentId,
  );
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.routingTargetInstrumentId,
  );
  const { setField } = useInstrumentFormActions();

  const targetOptions = buildTargetInstrumentOptions(
    getCompatibleRoutingTargets({ instruments, currentId: id, currency }),
    t,
  );
  const emptyDescription =
    targetOptions.items.length === 0
      ? t("portfolio.form.rules.noCompatibleRoutingTargets")
      : undefined;

  return (
    <FormSelectField
      label={t("portfolio.form.rules.routingTargetLabel")}
      value={targetId}
      options={targetOptions}
      placeholder={t("portfolio.form.rules.routingTargetPlaceholder")}
      onValueChange={(nextTarget) =>
        setField("routingTargetInstrumentId", nextTarget)
      }
      disabled={targetOptions.items.length === 0}
      description={emptyDescription}
      error={error}
      triggerClassName={FORM_CARD_SURFACE_CLASS}
      className={className}
    />
  );
};

export const InstrumentRulesSection: FC = () => {
  const t = useT();
  const { isMobile } = useViewportLayout();
  const rulesExpanded = useInstrumentFormSelector(
    (state) => state.rulesExpanded,
  );
  const kind = useInstrumentFormSelector((state) => state.draft.kind);
  const payoutScheduleKind = useInstrumentFormSelector(
    (state) => state.draft.payoutScheduleKind,
  );
  const interestRoutingKind = useInstrumentFormSelector(
    (state) => state.draft.interestRoutingKind,
  );
  const { setRulesExpanded } = useInstrumentFormActions();

  const rowClassName = getFormRowClassName(isMobile);
  const columnClassName = getFormColumnClassName(isMobile);

  return (
    <Collapsible
      open={rulesExpanded}
      onOpenChange={setRulesExpanded}
      className="overflow-hidden rounded-2xl border border-border bg-surface-inset/70"
    >
      <CollapsibleTrigger className="min-h-11 flex-row items-center justify-between gap-3 px-3.5 py-3 active:bg-white/5">
        <View className="min-w-0 flex-1">
          <Text className="font-sans-semibold text-xs text-foreground">
            {t("portfolio.form.rules.title")}
          </Text>
          <RulesSummaryText />
        </View>
        <Icon
          as={rulesExpanded ? ChevronUp : ChevronDown}
          className="size-4 shrink-0 text-muted-foreground"
        />
      </CollapsibleTrigger>

      <CollapsibleContent className="gap-3.5 border-t border-border/70 px-3.5 py-3.5">
        <View className={rowClassName}>
          <PayoutScheduleField className={columnClassName} />
          {kind === "savings_account" && (
            <AccrualBasisField className={columnClassName} />
          )}
        </View>
        {payoutScheduleKind === "day_of_month" && <PayoutDayField />}
        <View className={rowClassName}>
          <InterestRoutingField className={columnClassName} />
          {interestRoutingKind === "transfer" && (
            <RoutingTargetField className={columnClassName} />
          )}
        </View>
        {kind === "term_deposit" && <MaturityRulesFields />}
        <CapabilitySwitchesSection />
      </CollapsibleContent>
    </Collapsible>
  );
};
