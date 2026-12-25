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
        "flex min-h-16 w-full flex-row rounded-md border border-input bg-transparent px-3 py-2 text-base text-foreground shadow-sm shadow-black/5 md:text-sm dark:bg-input/30",
        "web:field-sizing-content web:resize-y web:transition-[color,box-shadow] web:outline-none web:focus-visible:border-ring web:focus-visible:ring-[3px] web:focus-visible:ring-ring/50 web:disabled:cursor-not-allowed web:aria-invalid:border-destructive web:aria-invalid:ring-destructive/20 web:dark:aria-invalid:ring-destructive/40",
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
