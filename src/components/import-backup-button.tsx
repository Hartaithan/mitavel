import { useT } from "@/i18n/hooks";
import { Button } from "@/ui/button";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { toast } from "@/ui/toast";
import { cn } from "@/utils/styles";
import { Upload } from "lucide-react-native";
import type { FC } from "react";

interface ImportBackupButtonProps {
  readonly className?: string;
}

export const ImportBackupButton: FC<ImportBackupButtonProps> = ({
  className,
}) => {
  const t = useT();

  const handlePress = (): void => {
    // todo(app-settings-and-backup): replace with JSON backup import flow
    toast.info("JSON backup import is coming soon with backup settings.");
  };

  return (
    <Button
      variant="secondary"
      className={cn(
        "min-h-11 rounded-xl border border-border px-5 lg:h-10 lg:min-h-10",
        className,
      )}
      onPress={handlePress}
    >
      <Icon as={Upload} className="size-4 text-secondary-foreground" />
      <Text>{t("backup.importButton")}</Text>
    </Button>
  );
};
