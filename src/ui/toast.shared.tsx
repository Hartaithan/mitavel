import { Icon } from "@/ui/icon";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
} from "lucide-react-native";
import type * as React from "react";
import { ActivityIndicator } from "react-native";

const DEFAULT_TOASTER_PROPS = {
  duration: 3000,
  visibleToasts: 3,
  closeButton: false,
  theme: "dark",
} as const;

interface ToastIconsMap {
  readonly success: React.ReactNode;
  readonly info: React.ReactNode;
  readonly warning: React.ReactNode;
  readonly error: React.ReactNode;
  readonly loading: React.ReactNode;
}

const TOAST_ICONS: ToastIconsMap = {
  success: (
    <Icon
      as={CheckCircle2}
      aria-hidden={true}
      className="size-4 text-positive"
    />
  ),
  info: <Icon as={Info} aria-hidden={true} className="size-4 text-ring" />,
  warning: (
    <Icon
      as={AlertTriangle}
      aria-hidden={true}
      className="size-4 text-warning"
    />
  ),
  error: (
    <Icon
      as={AlertCircle}
      aria-hidden={true}
      className="size-4 text-negative"
    />
  ),
  loading: <ActivityIndicator size="small" />,
};

interface ToastAction {
  readonly label: string;
  readonly onClick: () => void;
}

const mapToastAction = (action?: ToastAction): ToastAction | undefined => {
  if (!action) return undefined;
  return {
    label: action.label,
    onClick: () => action.onClick(),
  };
};

type ToastId = string | number;

interface ToastOptions {
  readonly id?: ToastId;
  readonly description?: string;
  readonly duration?: number;
  readonly dismissible?: boolean;
  readonly action?: ToastAction;
  readonly cancel?: ToastAction;
  readonly onDismiss?: () => void;
  readonly onAutoClose?: () => void;
}

interface MappedToastOptions {
  readonly id?: ToastId;
  readonly description?: string;
  readonly duration?: number;
  readonly dismissible?: boolean;
  readonly action?: ToastAction;
  readonly cancel?: ToastAction;
  readonly onDismiss?: () => void;
  readonly onAutoClose?: () => void;
}

const mapToastOptions = (
  options?: ToastOptions,
): MappedToastOptions | undefined => {
  if (!options) return undefined;
  const { onDismiss, onAutoClose } = options;
  return {
    id: options.id,
    description: options.description,
    duration: options.duration,
    dismissible: options.dismissible,
    action: mapToastAction(options.action),
    cancel: mapToastAction(options.cancel),
    onDismiss: onDismiss ? () => onDismiss() : undefined,
    onAutoClose: onAutoClose ? () => onAutoClose() : undefined,
  };
};

interface SonnerLike {
  (title: string, options?: MappedToastOptions): ToastId;
  readonly success: (title: string, options?: MappedToastOptions) => ToastId;
  readonly info: (title: string, options?: MappedToastOptions) => ToastId;
  readonly warning: (title: string, options?: MappedToastOptions) => ToastId;
  readonly error: (title: string, options?: MappedToastOptions) => ToastId;
  readonly loading: (title: string, options?: MappedToastOptions) => ToastId;
  readonly dismiss: (id?: ToastId) => void;
}

interface ToastCallable {
  (title: string, options?: ToastOptions): ToastId;
  readonly success: (title: string, options?: ToastOptions) => ToastId;
  readonly info: (title: string, options?: ToastOptions) => ToastId;
  readonly warning: (title: string, options?: ToastOptions) => ToastId;
  readonly error: (title: string, options?: ToastOptions) => ToastId;
  readonly loading: (title: string, options?: ToastOptions) => ToastId;
  readonly dismiss: (id?: ToastId) => void;
}

const createToastFacade = (impl: SonnerLike): ToastCallable => {
  const base = (title: string, options?: ToastOptions): ToastId =>
    impl(title, mapToastOptions(options));

  return Object.assign(base, {
    success: (title: string, options?: ToastOptions): ToastId =>
      impl.success(title, mapToastOptions(options)),
    info: (title: string, options?: ToastOptions): ToastId =>
      impl.info(title, mapToastOptions(options)),
    warning: (title: string, options?: ToastOptions): ToastId =>
      impl.warning(title, mapToastOptions(options)),
    error: (title: string, options?: ToastOptions): ToastId =>
      impl.error(title, mapToastOptions(options)),
    loading: (title: string, options?: ToastOptions): ToastId =>
      impl.loading(title, mapToastOptions(options)),
    dismiss: (id?: ToastId): void => {
      impl.dismiss(id);
    },
  });
};

interface ToasterProps {
  readonly duration?: number;
  readonly visibleToasts?: number;
  readonly closeButton?: boolean;
}

export {
  createToastFacade,
  DEFAULT_TOASTER_PROPS,
  mapToastOptions,
  TOAST_ICONS,
  type MappedToastOptions,
  type SonnerLike,
  type ToastAction,
  type ToastCallable,
  type ToasterProps,
  type ToastIconsMap,
  type ToastId,
  type ToastOptions,
};
