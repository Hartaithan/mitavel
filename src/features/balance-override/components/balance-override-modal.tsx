import { OverridePreviewSection } from "@/features/balance-override/components/override-preview-section";
import type {
  BalanceOverrideFieldErrors,
  OverrideAnchorDateBounds,
  SimulatedBalanceResult,
} from "@/features/balance-override/models/override-balance";
import {
  computeSimulatedBalanceOnDate,
  getOverrideAnchorDateBounds,
  validateBalanceOverride,
} from "@/features/balance-override/utils/override-balance";
import { FormDateField } from "@/features/form/components/form-date-field";
import { FormTextField } from "@/features/form/components/form-text-field";
import { getInstrumentDisplayName } from "@/features/portfolio/utils/instrument-labels";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import {
  useCalculationAnchorDate,
  usePortfolioActions,
  useWorkingDraft,
} from "@/hooks/use-portfolio";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useFormatters, useT } from "@/i18n/hooks";
import type { Translator } from "@/i18n/types";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { Button } from "@/ui/button";
import {
  SheetModal,
  SheetModalBody,
  SheetModalClose,
  SheetModalContent,
  SheetModalDescription,
  SheetModalFooter,
  SheetModalHeader,
  SheetModalTitle,
} from "@/ui/sheet-modal";
import { Text } from "@/ui/text";
import { toast } from "@/ui/toast";
import { cn } from "@/utils/styles";
import { useState, type FC } from "react";
import { View } from "react-native";

interface ResolveSimulatedBalanceParams {
  readonly snapshot: PortfolioSnapshot;
  readonly instrument: ProjectionInstrument;
  readonly balanceAnchorDate: string;
  readonly bounds: OverrideAnchorDateBounds | undefined;
  readonly t: Translator;
}

const resolveSimulatedBalance = ({
  snapshot,
  instrument,
  balanceAnchorDate,
  bounds,
  t,
}: ResolveSimulatedBalanceParams): SimulatedBalanceResult | undefined => {
  if (bounds === undefined) return undefined;
  if (!isValidCalendarDate(balanceAnchorDate)) return undefined;
  if (
    balanceAnchorDate < bounds.minDate ||
    balanceAnchorDate > bounds.maxDate
  ) {
    return undefined;
  }
  if (!snapshot.instruments.some((entry) => entry.id === instrument.id)) {
    return undefined;
  }

  return computeSimulatedBalanceOnDate({
    snapshot,
    instrumentId: instrument.id,
    targetDate: balanceAnchorDate,
    fallbackSourceName: (source) => getInstrumentDisplayName(source, t),
  });
};

interface BalanceOverrideBodyProps {
  readonly instrument: ProjectionInstrument;
  readonly onClose: () => void;
}

const BalanceOverrideBody: FC<BalanceOverrideBodyProps> = ({
  instrument,
  onClose,
}) => {
  const workingDraft = useWorkingDraft();
  const calculationAnchorDate = useCalculationAnchorDate();
  const { overrideInstrumentBalance } = usePortfolioActions();
  const t = useT();
  const { formatNumber } = useFormatters();
  const { isMobile } = useViewportLayout();

  const [actualBalanceInput, setActualBalanceInput] = useState("");
  const [balanceAnchorDate, setBalanceAnchorDate] = useState<string>(
    calculationAnchorDate,
  );
  const [fieldErrors, setFieldErrors] = useState<BalanceOverrideFieldErrors>(
    {},
  );

  const bounds = getOverrideAnchorDateBounds(instrument, calculationAnchorDate);
  const simulatedResult = resolveSimulatedBalance({
    snapshot: workingDraft,
    instrument,
    balanceAnchorDate,
    bounds,
    t,
  });
  const instrumentName = getInstrumentDisplayName(instrument, t);
  const rateLabel = t("templates.ratePerAnnum", {
    rate: formatNumber(instrument.annualRate * 100, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    }),
  });
  const footerButtonClass = cn(
    "min-h-11 rounded-xl sm:h-9 sm:min-h-0",
    isMobile && "flex-1",
  );

  const clearFieldError = (field: keyof BalanceOverrideFieldErrors): void => {
    if (fieldErrors[field] !== undefined) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleActualBalanceChange = (nextValue: string): void => {
    setActualBalanceInput(nextValue);
    clearFieldError("actualBalance");
  };

  const handleAnchorDateChange = (nextDate: string): void => {
    setBalanceAnchorDate(nextDate);
    clearFieldError("balanceAnchorDate");
  };

  const handleSubmit = (): void => {
    const validation = validateBalanceOverride({
      instrument,
      calculationAnchorDate,
      actualBalanceInput,
      balanceAnchorDate,
    });

    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      return;
    }

    try {
      overrideInstrumentBalance(
        instrument.id,
        validation.balance,
        validation.balanceAnchorDate,
      );
      toast.success(
        t("portfolio.toast.balanceOverridden", {
          name: instrumentName,
        }),
      );
      onClose();
    } catch {
      toast.error(t("portfolio.toast.saveFailed"));
    }
  };

  return (
    <>
      <SheetModalHeader className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1 gap-1">
          <SheetModalTitle>{t("portfolio.override.title")}</SheetModalTitle>
          <SheetModalDescription>
            {t("portfolio.override.subtitle", {
              name: instrumentName,
              rate: rateLabel,
            })}
          </SheetModalDescription>
        </View>
        <SheetModalClose />
      </SheetModalHeader>

      <SheetModalBody contentContainerClassName="gap-4">
        {simulatedResult !== undefined && (
          <OverridePreviewSection
            simulatedResult={simulatedResult}
            anchorDate={balanceAnchorDate}
            currentBalanceAnchorDate={instrument.balanceAnchorDate}
            currency={instrument.currency}
            actualBalanceInput={actualBalanceInput}
          />
        )}

        <FormTextField
          label={t("portfolio.override.actualBalanceLabel", {
            currency: instrument.currency,
          })}
          value={actualBalanceInput}
          onChangeText={handleActualBalanceChange}
          placeholder={t("portfolio.override.actualBalancePlaceholder")}
          description={t("portfolio.override.description")}
          error={fieldErrors.actualBalance}
          numeric
          keyboardType="decimal-pad"
          inputMode="decimal"
          inputClassName="font-sans-bold text-sm"
        />

        <FormDateField
          label={t("portfolio.override.anchorDateLabel")}
          value={balanceAnchorDate}
          onChange={handleAnchorDateChange}
          minDate={bounds?.minDate}
          maxDate={bounds?.maxDate}
          error={fieldErrors.balanceAnchorDate}
        />
      </SheetModalBody>

      <SheetModalFooter>
        <Button
          variant="secondary"
          onPress={onClose}
          className={cn("border border-border", footerButtonClass)}
        >
          <Text>{t("common.cancel")}</Text>
        </Button>
        <Button
          variant="default"
          onPress={handleSubmit}
          className={footerButtonClass}
        >
          <Text>{t("portfolio.override.submit")}</Text>
        </Button>
      </SheetModalFooter>
    </>
  );
};

interface BalanceOverrideModalProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly instrument?: ProjectionInstrument;
}

export const BalanceOverrideModal: FC<BalanceOverrideModalProps> = ({
  open,
  onOpenChange,
  instrument,
}) => {
  const { isDesktop } = useViewportLayout();

  return (
    <SheetModal open={open} onOpenChange={onOpenChange}>
      <SheetModalContent className={isDesktop ? "max-w-md" : undefined}>
        {instrument !== undefined && (
          <BalanceOverrideBody
            key={instrument.id}
            instrument={instrument}
            onClose={() => onOpenChange(false)}
          />
        )}
      </SheetModalContent>
    </SheetModal>
  );
};
