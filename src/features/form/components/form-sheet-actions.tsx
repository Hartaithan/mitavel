import { FormSecondaryButton } from "@/features/form/components/form-secondary-button";
import { Button } from "@/ui/button";
import { Icon } from "@/ui/icon";
import { SheetModalFooter } from "@/ui/sheet-modal";
import { Text } from "@/ui/text";
import { Trash2 } from "lucide-react-native";
import type { FC } from "react";

interface FormSheetFooterProps {
  readonly cancelLabel: string;
  readonly submitLabel: string;
  readonly onCancel: () => void;
  readonly onSubmit: () => void;
}

export const FormSheetFooter: FC<FormSheetFooterProps> = ({
  cancelLabel,
  submitLabel,
  onCancel,
  onSubmit,
}) => (
  <SheetModalFooter>
    <FormSecondaryButton onPress={onCancel} className="flex-2 sm:flex-none">
      <Text>{cancelLabel}</Text>
    </FormSecondaryButton>
    <Button
      onPress={onSubmit}
      className="min-h-11 flex-3 rounded-xl sm:flex-none lg:min-h-10"
    >
      <Text>{submitLabel}</Text>
    </Button>
  </SheetModalFooter>
);

interface FormDeleteButtonProps {
  readonly label: string;
  readonly onPress: () => void;
}

export const FormDeleteButton: FC<FormDeleteButtonProps> = ({
  label,
  onPress,
}) => (
  <FormSecondaryButton onPress={onPress} className="w-full">
    <Icon as={Trash2} className="size-4 text-negative" />
    <Text className="text-negative">{label}</Text>
  </FormSecondaryButton>
);
