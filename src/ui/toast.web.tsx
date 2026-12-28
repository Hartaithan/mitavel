import { useViewportLayout } from "@/hooks/use-viewport-layout";
import {
  createToastFacade,
  DEFAULT_TOASTER_PROPS,
  TOAST_ICONS,
  type ToastAction,
  type ToastCallable,
  type ToasterProps,
  type ToastIconsMap,
  type ToastId,
  type ToastOptions,
} from "@/ui/toast.shared";
import {
  toast as sonnerToast,
  Toaster as SonnerToaster,
  type ToasterProps as SonnerToasterProps,
} from "sonner";

type WebToastOptions = NonNullable<SonnerToasterProps["toastOptions"]>;

const toast = createToastFacade(sonnerToast);

const WEB_TOAST_OPTIONS: WebToastOptions = {
  unstyled: true,
  classNames: {
    toast:
      "flex w-full items-center gap-3 rounded-xl border border-glass-border bg-glass-tooltip px-4 py-3 font-sans text-popover-foreground shadow-lg shadow-black/25",
    icon: "shrink-0",
    content: "flex min-w-0 flex-1 flex-col gap-0.5",
    title: "font-sans-semibold text-[13px] leading-4.5 text-popover-foreground",
    description: "font-sans text-xs leading-4 text-foreground-secondary",
    actionButton:
      "shrink-0 cursor-pointer rounded-lg bg-secondary px-3 py-1.5 font-sans-semibold text-xs text-secondary-foreground transition-colors motion-reduce:transition-none hover:bg-secondary/80 focus-visible:outline-2 focus-visible:outline-ring",
    cancelButton:
      "shrink-0 cursor-pointer rounded-lg bg-transparent px-2 py-1.5 font-sans-medium text-xs text-foreground-secondary transition-colors motion-reduce:transition-none hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-ring",
    closeButton:
      "cursor-pointer rounded-full border border-glass-border bg-glass-tooltip p-1 text-muted-foreground transition-colors motion-reduce:transition-none hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring",
    success: "border-positive/30",
    warning: "border-warning/30",
    error: "border-negative/30",
    info: "border-glass-border",
  },
};

const Toaster = ({
  duration = DEFAULT_TOASTER_PROPS.duration,
  visibleToasts = DEFAULT_TOASTER_PROPS.visibleToasts,
  closeButton = DEFAULT_TOASTER_PROPS.closeButton,
}: ToasterProps) => {
  const { isDesktop } = useViewportLayout();
  return (
    <SonnerToaster
      theme={DEFAULT_TOASTER_PROPS.theme}
      position={isDesktop ? "top-right" : "top-center"}
      duration={duration}
      visibleToasts={visibleToasts}
      closeButton={closeButton}
      icons={TOAST_ICONS}
      toastOptions={WEB_TOAST_OPTIONS}
    />
  );
};

export {
  toast,
  Toaster,
  type ToastAction,
  type ToastCallable,
  type ToasterProps,
  type ToastIconsMap,
  type ToastId,
  type ToastOptions,
};
