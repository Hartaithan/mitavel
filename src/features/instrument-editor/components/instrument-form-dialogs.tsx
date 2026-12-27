import {
  useInstrumentFormActions,
  useInstrumentFormSelector,
} from "@/features/instrument-editor/components/instrument-form-store-context";
import type { InstrumentReferenceSummary } from "@/features/instrument-editor/models/instrument-form";
import { findInstrumentReferences } from "@/features/instrument-editor/utils/instrument-form-targets";
import { formatCashFlowDisplayName } from "@/features/portfolio/utils/cash-flow-display";
import { formatInstrumentDisplayName } from "@/features/portfolio/utils/instrument-labels";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { useWorkingDraft } from "@/hooks/use-portfolio";
import { useI18n, useT } from "@/i18n/hooks";
import type { I18n } from "@/i18n/models/i18n";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/ui/alert-dialog";
import {
  Banner,
  BannerContent,
  BannerDescription,
  BannerIcon,
} from "@/ui/banner";
import { Text } from "@/ui/text";
import { scheduleAfterDialogClose } from "@/utils/modal-close-scheduler";
import type { FC } from "react";
import { View } from "react-native";

interface ReferenceItem {
  readonly id: string;
  readonly label: string;
}

const buildReferenceItems = (
  i18n: I18n,
  references: InstrumentReferenceSummary,
): readonly ReferenceItem[] => {
  const { t } = i18n;
  const items: ReferenceItem[] = [];
  for (const source of references.routingSources) {
    items.push({
      id: `routing-${source.id}`,
      label: t("portfolio.delete.routingReference", {
        name: formatInstrumentDisplayName(i18n, source),
      }),
    });
  }
  for (const source of references.maturitySources) {
    items.push({
      id: `maturity-${source.id}`,
      label: t("portfolio.delete.maturityReference", {
        name: formatInstrumentDisplayName(i18n, source),
      }),
    });
  }
  for (const rule of references.cashFlowRules) {
    items.push({
      id: `cashflow-${rule.id}`,
      label: t("portfolio.delete.cashFlowReference", {
        name: formatCashFlowDisplayName(i18n, rule),
      }),
    });
  }
  return items;
};

export const DiscardChangesDialog: FC = () => {
  const t = useT();
  const open = useInstrumentFormSelector(
    (state) => state.activeDialog === "discard",
  );
  const { setActiveDialog, confirmDiscard } = useInstrumentFormActions();

  const handleOpenChange = (nextOpen: boolean): void => {
    setActiveDialog(nextOpen ? "discard" : "none");
  };

  const handleConfirmDiscard = (): void => {
    setActiveDialog("none");
    scheduleAfterDialogClose(confirmDiscard);
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("portfolio.form.discard.title")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("portfolio.form.discard.description")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            <Text>{t("portfolio.form.discard.stay")}</Text>
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onPress={handleConfirmDiscard}
          >
            <Text>{t("portfolio.form.discard.confirm")}</Text>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

interface DeleteReferencesBannerProps {
  readonly i18n: I18n;
  readonly references: InstrumentReferenceSummary;
}

const DeleteReferencesBanner: FC<DeleteReferencesBannerProps> = ({
  i18n,
  references,
}) => {
  const { t } = i18n;
  const referenceItems = buildReferenceItems(i18n, references);

  return (
    <Banner variant="warning">
      <BannerIcon />
      <BannerContent>
        <BannerDescription>
          {t("portfolio.delete.referencesWarning")}
        </BannerDescription>
        <View className="mt-1 gap-0.5">
          {referenceItems.map((item) => (
            <Text
              key={item.id}
              className="text-xs leading-4 text-foreground-secondary"
            >
              {`- ${item.label}`}
            </Text>
          ))}
        </View>
      </BannerContent>
    </Banner>
  );
};

interface DeleteInstrumentDialogBodyProps {
  readonly instrument: ProjectionInstrument;
  readonly onConfirmDelete: () => void;
}

const DeleteInstrumentDialogBody: FC<DeleteInstrumentDialogBodyProps> = ({
  instrument,
  onConfirmDelete,
}) => {
  const i18n = useI18n();
  const { t } = i18n;
  const workingDraft = useWorkingDraft();
  const { setActiveDialog } = useInstrumentFormActions();

  const references = findInstrumentReferences(workingDraft, instrument.id);
  const displayName = formatInstrumentDisplayName(i18n, instrument);

  const handleConfirmDelete = (): void => {
    setActiveDialog("none");
    scheduleAfterDialogClose(onConfirmDelete);
  };

  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{t("portfolio.delete.title")}</AlertDialogTitle>
        <AlertDialogDescription>
          {t("portfolio.delete.description", { name: displayName })}
        </AlertDialogDescription>
      </AlertDialogHeader>
      {references.hasReferences && (
        <DeleteReferencesBanner i18n={i18n} references={references} />
      )}
      <AlertDialogFooter>
        <AlertDialogCancel>
          <Text>{t("portfolio.delete.cancel")}</Text>
        </AlertDialogCancel>
        <AlertDialogAction variant="destructive" onPress={handleConfirmDelete}>
          <Text>{t("portfolio.delete.confirm")}</Text>
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
};

interface DeleteInstrumentDialogProps {
  readonly instrument?: ProjectionInstrument;
  readonly onConfirmDelete: () => void;
}

export const DeleteInstrumentDialog: FC<DeleteInstrumentDialogProps> = ({
  instrument,
  onConfirmDelete,
}) => {
  const open = useInstrumentFormSelector(
    (state) => state.activeDialog === "delete",
  );
  const { setActiveDialog } = useInstrumentFormActions();

  const isOpen = open && instrument !== undefined;

  const handleOpenChange = (nextOpen: boolean): void => {
    setActiveDialog(nextOpen ? "delete" : "none");
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
      {isOpen && (
        <DeleteInstrumentDialogBody
          instrument={instrument}
          onConfirmDelete={onConfirmDelete}
        />
      )}
    </AlertDialog>
  );
};
