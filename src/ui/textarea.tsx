import { cn } from "@/utils/styles";
import { Platform, TextInput } from "react-native";

function Textarea({
  className,
  multiline = true,
  numberOfLines = Platform.select({ web: 2, native: 8 }), // On web, numberOfLines also determines initial height. On native, it determines the maximum height.
  placeholderTextColorClassName,
  ...props
}: React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>) {
  return (
    <TextInput
      className={cn(
        "flex min-h-20 w-full flex-row rounded-xl border border-input bg-secondary/55 px-3 py-2.5 font-sans-medium text-base text-foreground lg:text-sm",
        "web:field-sizing-content web:resize-y web:transition-colors web:outline-none web:hover:border-subtle-foreground web:focus-visible:border-ring web:focus-visible:ring-2 web:focus-visible:ring-ring/40 web:disabled:cursor-not-allowed web:aria-invalid:border-negative web:aria-invalid:ring-negative/30 web:motion-reduce:transition-none",
        props.editable === false && "opacity-50",
        className,
      )}
      placeholderTextColorClassName={Platform.select({
        native: cn("accent-muted-foreground", placeholderTextColorClassName),
      })}
      multiline={multiline}
      numberOfLines={numberOfLines}
      textAlignVertical="top"
      {...props}
    />
  );
}

export { Textarea };
