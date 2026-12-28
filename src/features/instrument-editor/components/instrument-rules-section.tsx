import { FormErrorMessage } from "@/features/form/components/form-error-message";
import { FormSelectField } from "@/features/form/components/form-select-field";
import { FormTextField } from "@/features/form/components/form-text-field";
import {
  useInstrumentFormActions,
  useInstrumentFormSelector,
  useInstrumentFormShallowSelector,
} from "@/features/instrument-editor/components/instrument-form-store-context";
import { CapabilitySwitchesSection } from "@/features/instrument-editor/components/instrument-rules-subfields";
import {
  ACCRUAL_BASIS_OPTIONS,
  INTEREST_ROUTING_OPTIONS,
} from "@/features/instrument-editor/constants/instrument-form";
import {
  buildTargetInstrumentOptions,
  formatInstrumentRulesSummary,
  getPayoutScheduleOptions,
} from "@/features/instrument-editor/utils/instrument-form-helpers";
import { getCompatibleRoutingTargets } from "@/features/instrument-editor/utils/instrument-form-targets";
import { useInstruments } from "@/hooks/use-portfolio";
import { useI18n, useT } from "@/i18n/hooks";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/ui/collapsible";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

const RulesSummaryText: FC = () => {
  const i18n = useI18n();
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
    <Text className="mt-0.5 text-xs leading-4 text-muted-foreground">
      {formatInstrumentRulesSummary(i18n, summarySlice, instruments)}
    </Text>
  );
};

const AccrualBasisField: FC = () => {
  const t = useT();
  const accrualBasis = useInstrumentFormSelector(
    (state) => state.draft.accrualBasis,
  );
  const error = useInstrumentFormSelector(
    (state) => state.fieldErrors.accrualBasis,
  );
  const { changeAccrualBasis } = useInstrumentFormActions();

  return (
    <FormSelectField
      label={t("portfolio.form.rules.accrualBasisLabel")}
      value={accrualBasis}
      options={ACCRUAL_BASIS_OPTIONS}
      placeholder={t("portfolio.form.rules.accrualBasisLabel")}
      onValueChange={changeAccrualBasis}
      error={error}
    />
  );
};

const AccrualRulesContent: FC = () => {
  const t = useT();
  const kind = useInstrumentFormSelector((state) => state.draft.kind);

  if (kind === "savings_account") return <AccrualBasisField />;

  return (
    <Text className="text-sm leading-5 text-muted-foreground">
      {t("portfolio.form.rules.depositAccrualNote")}
    </Text>
  );
};

const AccrualRulesGroup: FC = () => {
  const t = useT();

  return (
    <View className="gap-2">
      <Text className="font-sans-semibold text-sm leading-5 text-foreground">
        {t("portfolio.form.rules.accrualSectionTitle")}
      </Text>
      <AccrualRulesContent />
    </View>
  );
};

const PayoutScheduleField: FC = () => {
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

  if (isMinMonthlyBalance) {
    if (error === undefined) {
      return (
        <Text className="text-sm leading-5 text-muted-foreground">
          {t("portfolio.form.rules.minMonthlyBalanceNote")}
        </Text>
      );
    }
    return (
      <View className="gap-1.5">
        <Text className="text-sm leading-5 text-muted-foreground">
          {t("portfolio.form.rules.minMonthlyBalanceNote")}
        </Text>
        <Text className="text-xs text-negative">
          <FormErrorMessage error={error} />
        </Text>
      </View>
    );
  }

  return (
    <FormSelectField
      label={t("portfolio.form.rules.payoutScheduleLabel")}
      value={payoutScheduleKind}
      options={getPayoutScheduleOptions(kind)}
      placeholder={t("portfolio.form.rules.payoutScheduleLabel")}
      onValueChange={(nextKind) => setField("payoutScheduleKind", nextKind)}
      error={error}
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
    />
  );
};

const InterestRoutingField: FC = () => {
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
      options={INTEREST_ROUTING_OPTIONS}
      placeholder={t("portfolio.form.rules.interestRoutingLabel")}
      onValueChange={(nextKind) => setField("interestRoutingKind", nextKind)}
      error={error}
    />
  );
};

const RoutingTargetField: FC = () => {
  const i18n = useI18n();
  const { t } = i18n;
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
    i18n,
    getCompatibleRoutingTargets({ instruments, currentId: id, currency }),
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
    />
  );
};

const PayoutRulesGroup: FC = () => {
  const t = useT();
  const payoutScheduleKind = useInstrumentFormSelector(
    (state) => state.draft.payoutScheduleKind,
  );
  const interestRoutingKind = useInstrumentFormSelector(
    (state) => state.draft.interestRoutingKind,
  );

  return (
    <View className="gap-3">
      <Text className="font-sans-semibold text-sm leading-5 text-foreground">
        {t("portfolio.form.rules.payoutSectionTitle")}
      </Text>
      <PayoutScheduleField />
      {payoutScheduleKind === "day_of_month" && <PayoutDayField />}
      <InterestRoutingField />
      {interestRoutingKind === "transfer" && <RoutingTargetField />}
    </View>
  );
};

export const InstrumentRulesSection: FC = () => {
  const t = useT();
  const rulesExpanded = useInstrumentFormSelector(
    (state) => state.rulesExpanded,
  );
  const { setRulesExpanded } = useInstrumentFormActions();

  return (
    <Collapsible open={rulesExpanded} onOpenChange={setRulesExpanded}>
      <CollapsibleTrigger className="min-h-11 flex-row items-center justify-between gap-3 rounded-xl border border-input bg-secondary/55 px-3 py-2.5 active:bg-secondary/75 lg:min-h-10 web:cursor-pointer web:transition-colors web:hover:border-subtle-foreground web:focus-visible:border-ring web:focus-visible:ring-2 web:focus-visible:ring-ring/40 web:focus-visible:outline-none web:motion-reduce:transition-none">
        <View className="min-w-0 flex-1">
          <Text className="font-sans-semibold text-sm leading-5 text-foreground">
            {t("portfolio.form.rules.title")}
          </Text>
          <RulesSummaryText />
        </View>
        <Icon
          as={rulesExpanded ? ChevronUp : ChevronDown}
          className="size-4 shrink-0 text-muted-foreground"
        />
      </CollapsibleTrigger>

      <CollapsibleContent className="gap-4 pt-4">
        <AccrualRulesGroup />
        <PayoutRulesGroup />
        <CapabilitySwitchesSection />
      </CollapsibleContent>
    </Collapsible>
  );
};
