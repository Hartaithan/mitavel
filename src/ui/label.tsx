import { cn } from "@/utils/styles";
import * as LabelPrimitive from "@rn-primitives/label";

function Label({
  className,
  onPress,
  onLongPress,
  onPressIn,
  onPressOut,
  disabled,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Text>) {
  return (
    <LabelPrimitive.Root
      className={cn(
        "flex flex-row items-center gap-2 select-none",
        "web:cursor-default web:leading-none web:group-data-[disabled=true]:pointer-events-none web:group-data-[disabled=true]:opacity-50 web:peer-disabled:cursor-not-allowed web:peer-disabled:opacity-50",
        disabled && "opacity-50",
      )}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled}
    >
      <LabelPrimitive.Text
        className={cn(
          "font-sans-medium text-sm text-foreground web:leading-4.5",
          className,
        )}
        {...props}
      />
    </LabelPrimitive.Root>
  );
}

export { Label };
