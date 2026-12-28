import { FONT_FACE } from "@/constants/fonts";
import { useThemeColor } from "@/hooks/use-theme-color";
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
  type SwipeDirection,
} from "sonner-native";

type NativeToastOptions = NonNullable<SonnerToasterProps["toastOptions"]>;

const SWIPE_DIRECTIONS: SwipeDirection[] = ["top", "left", "right"];

const TOAST_THEME_VARIABLES = [
  "--color-glass-tooltip",
  "--color-popover-foreground",
  "--color-foreground-secondary",
  "--color-glass-border",
  "--color-secondary",
  "--color-secondary-foreground",
  "--color-positive",
  "--color-warning",
  "--color-negative",
] as const;

const HEX_COLOR_RE = /^#([0-9a-f]{6})$/i;
const RGB_COLOR_RE =
  /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/i;
const SUBTLE_BORDER_ALPHA = 0.3;

const toSubtleBorderColor = (color: string | undefined): string | undefined => {
  if (!color) return undefined;
  const trimmed = color.trim();
  const hexMatch = HEX_COLOR_RE.exec(trimmed);
  if (hexMatch) {
    const hex = hexMatch[1];
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${SUBTLE_BORDER_ALPHA})`;
  }
  const rgbMatch = RGB_COLOR_RE.exec(trimmed);
  if (rgbMatch) {
    const [, r, g, b] = rgbMatch;
    return `rgba(${r}, ${g}, ${b}, ${SUBTLE_BORDER_ALPHA})`;
  }
  return color;
};

const toast = createToastFacade(sonnerToast);

const buildNativeToastOptions = (
  colors: ReturnType<typeof useThemeColor<typeof TOAST_THEME_VARIABLES>>,
): NativeToastOptions => {
  const [
    glassTooltip,
    popoverForeground,
    foregroundSecondary,
    glassBorder,
    secondary,
    secondaryForeground,
    positive,
    warning,
    negative,
  ] = colors;

  return {
    style: {
      borderRadius: 12,
      borderWidth: 1,
      borderColor: glassBorder,
      backgroundColor: glassTooltip,
    },
    titleStyle: {
      fontFamily: FONT_FACE.sansSemibold,
      fontSize: 13,
      lineHeight: 18,
      color: popoverForeground,
    },
    descriptionStyle: {
      fontFamily: FONT_FACE.sans,
      fontSize: 12,
      lineHeight: 16,
      color: foregroundSecondary,
    },
    actionButtonStyle: {
      borderRadius: 8,
      borderWidth: 0,
      backgroundColor: secondary,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    actionButtonTextStyle: {
      fontFamily: FONT_FACE.sansSemibold,
      fontSize: 12,
      lineHeight: 16,
      color: secondaryForeground,
    },
    cancelButtonStyle: {
      borderRadius: 8,
      backgroundColor: "transparent",
    },
    cancelButtonTextStyle: {
      fontFamily: FONT_FACE.sansMedium,
      fontSize: 12,
      lineHeight: 16,
      color: foregroundSecondary,
    },
    success: {
      borderColor: toSubtleBorderColor(positive),
    },
    warning: {
      borderColor: toSubtleBorderColor(warning),
    },
    error: {
      borderColor: toSubtleBorderColor(negative),
    },
    info: {
      borderColor: glassBorder,
    },
  };
};

const Toaster = ({
  duration = DEFAULT_TOASTER_PROPS.duration,
  visibleToasts = DEFAULT_TOASTER_PROPS.visibleToasts,
  closeButton = DEFAULT_TOASTER_PROPS.closeButton,
}: ToasterProps) => {
  const colors = useThemeColor(TOAST_THEME_VARIABLES);
  return (
    <SonnerToaster
      theme={DEFAULT_TOASTER_PROPS.theme}
      position="top-center"
      duration={duration}
      visibleToasts={visibleToasts}
      closeButton={closeButton}
      enableStacking
      swipeDirections={SWIPE_DIRECTIONS}
      icons={TOAST_ICONS}
      toastOptions={buildNativeToastOptions(colors)}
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
