import { cn } from "@/utils/styles";
import * as SwitchPrimitives from "@rn-primitives/switch";

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitives.Root>) {
  return (
    <SwitchPrimitives.Root
      className={cn(
        "peer flex h-6 w-10 shrink-0 flex-row items-center rounded-full border",
        "web:inline-flex web:transition-colors web:outline-none web:focus-visible:border-ring web:focus-visible:ring-2 web:focus-visible:ring-ring/50 web:disabled:cursor-not-allowed web:motion-reduce:transition-none",
        props.checked
          ? "border-transparent bg-primary"
          : "border-input bg-secondary web:hover:border-subtle-foreground",
        props.disabled && "opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitives.Thumb
        className={cn(
          "size-4.5 rounded-full transition-transform web:pointer-events-none web:block web:ring-0 web:motion-reduce:transition-none",
          props.checked
            ? "translate-x-4.5 bg-primary-foreground"
            : "translate-x-0.5 bg-foreground",
        )}
      />
    </SwitchPrimitives.Root>
  );
}

export { Switch };
