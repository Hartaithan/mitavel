import {
  useInstrumentFormActions,
  useInstrumentFormSelector,
} from "@/features/instrument-editor/components/instrument-form-store-context";
import type { InstrumentReferenceSummary } from "@/features/instrument-editor/models/instrument-form";
import { findInstrumentReferences } from "@/features/instrument-editor/utils/instrument-form-targets";
import { getInstrumentDisplayName } from "@/features/portfolio/utils/instrument-labels";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { useWorkingDraft } from "@/hooks/use-portfolio";
import { useT } from "@/i18n/hooks";
import type { Translator } from "@/i18n/models/translation";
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
  references: InstrumentReferenceSummary,
  t: Translator,
): readonly ReferenceItem[] => {
  const items: ReferenceItem[] = [];
  for (const source of references.routingSources) {
    items.push({
      id: `routing-${source.id}`,
      label: t("portfolio.delete.routingReference", {
        name: getInstrumentDisplayName(source, t),
      }),
    });
  }
  for (const source of references.maturitySources) {
    items.push({
      id: `maturity-${source.id}`,
      label: t("portfolio.delete.maturityReference", {
        name: getInstrumentDisplayName(source, t),
      }),
    });
  }
  for (const rule of references.cashFlowRules) {
    const ruleName = rule.name?.trim() || rule.id;
    items.push({
      id: `cashflow-${rule.id}`,
      label: t("portfolio.delete.cashFlowReference", {
        name: ruleName,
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
  readonly referenceItems: readonly ReferenceItem[];
}

const DeleteReferencesBanner: FC<DeleteReferencesBannerProps> = ({
  referenceItems,
}) => {
  const t = useT();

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

interface DeleteInstrumentDialogProps {
  readonly instrument?: ProjectionInstrument;
  readonly onConfirmDelete: () => void;
}

export const DeleteInstrumentDialog: FC<DeleteInstrumentDialogProps> = ({
  instrument,
  onConfirmDelete,
}) => {
  const t = useT();
  const workingDraft = useWorkingDraft();
  const open = useInstrumentFormSelector(
    (state) => state.activeDialog === "delete",
  );
  const { setActiveDialog } = useInstrumentFormActions();

  const shouldCompute = open && instrument !== undefined;
  const references = shouldCompute
    ? findInstrumentReferences(workingDraft, instrument.id)
    : undefined;
  const referenceItems =
    references !== undefined && references.hasReferences
      ? buildReferenceItems(references, t)
      : [];
  const displayName = shouldCompute
    ? getInstrumentDisplayName(instrument, t)
    : "";

  const handleOpenChange = (nextOpen: boolean): void => {
    setActiveDialog(nextOpen ? "delete" : "none");
  };

  const handleConfirmDelete = (): void => {
    setActiveDialog("none");
    scheduleAfterDialogClose(onConfirmDelete);
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("portfolio.delete.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("portfolio.delete.description", { name: displayName })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {referenceItems.length > 0 && (
          <DeleteReferencesBanner referenceItems={referenceItems} />
        )}

        <AlertDialogFooter>
          <AlertDialogCancel>
            <Text>{t("portfolio.delete.cancel")}</Text>
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onPress={handleConfirmDelete}
          >
            <Text>{t("portfolio.delete.confirm")}</Text>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
