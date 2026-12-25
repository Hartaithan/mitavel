import { cn } from "@/utils/styles";
import { Platform, TextInput } from "react-native";

function Input({
  className,
  placeholderTextColorClassName,
  ...props
}: React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>) {
  return (
    <TextInput
      className={cn(
        "flex h-10 w-full min-w-0 flex-row items-center rounded-md border border-input bg-background px-3 py-1 text-base leading-5 text-foreground shadow-sm shadow-black/5 sm:h-9 dark:bg-input/30",
        "web:transition-[color,box-shadow] web:outline-none web:selection:bg-primary web:selection:text-primary-foreground web:focus-visible:border-ring web:focus-visible:ring-[3px] web:focus-visible:ring-ring/50 web:aria-invalid:border-destructive web:aria-invalid:ring-destructive/20 web:md:text-sm web:dark:aria-invalid:ring-destructive/40",
        props.editable === false &&
          "opacity-50 web:disabled:pointer-events-none web:disabled:cursor-not-allowed",
        className,
      )}
      placeholderTextColorClassName={Platform.select({
        native: cn("accent-muted-foreground", placeholderTextColorClassName),
      })}
      {...props}
    />
  );
}

export { Input };
