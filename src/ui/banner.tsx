import { Icon } from "@/ui/icon";
import { Text, TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import { cva, type VariantProps } from "class-variance-authority";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  type LucideIcon,
} from "lucide-react-native";
import * as React from "react";
import { Pressable, View } from "react-native";

interface BannerToneConfig {
  readonly container: string;
  readonly text: string;
  readonly icon: LucideIcon;
}

const BANNER_TONES = {
  info: {
    container: "border-primary/30 bg-primary/15",
    text: "text-ring",
    icon: Info,
  },
  positive: {
    container: "border-positive/30 bg-positive-muted",
    text: "text-positive",
    icon: CheckCircle2,
  },
  warning: {
    container: "border-warning/30 bg-warning-muted",
    text: "text-warning",
    icon: AlertTriangle,
  },
  negative: {
    container: "border-negative/30 bg-negative-muted",
    text: "text-negative",
    icon: AlertCircle,
  },
} as const satisfies Record<string, BannerToneConfig>;

type BannerVariant = keyof typeof BANNER_TONES;

const DEFAULT_BANNER_VARIANT: BannerVariant = "info";

const BannerContext = React.createContext<BannerVariant>(
  DEFAULT_BANNER_VARIANT,
);

const bannerVariants = cva(
  "flex-row items-start gap-3 rounded-xl border px-3.5 py-3",
  {
    variants: {
      variant: {
        info: BANNER_TONES.info.container,
        positive: BANNER_TONES.positive.container,
        warning: BANNER_TONES.warning.container,
        negative: BANNER_TONES.negative.container,
      },
    },
    defaultVariants: {
      variant: DEFAULT_BANNER_VARIANT,
    },
  },
);

const bannerTextVariants = cva("text-sm", {
  variants: {
    variant: {
      info: BANNER_TONES.info.text,
      positive: BANNER_TONES.positive.text,
      warning: BANNER_TONES.warning.text,
      negative: BANNER_TONES.negative.text,
    },
  },
  defaultVariants: {
    variant: DEFAULT_BANNER_VARIANT,
  },
});

type BannerProps = React.ComponentProps<typeof View> &
  VariantProps<typeof bannerVariants>;

const Banner = ({ className, variant, role, ...props }: BannerProps) => {
  const resolvedVariant: BannerVariant = variant ?? DEFAULT_BANNER_VARIANT;
  const resolvedRole =
    role ?? (resolvedVariant === "negative" ? "alert" : "status");
  return (
    <BannerContext.Provider value={resolvedVariant}>
      <TextClassContext.Provider
        value={bannerTextVariants({ variant: resolvedVariant })}
      >
        <View
          role={resolvedRole}
          className={cn(
            bannerVariants({ variant: resolvedVariant }),
            className,
          )}
          {...props}
        />
      </TextClassContext.Provider>
    </BannerContext.Provider>
  );
};

type BannerIconProps = React.ComponentProps<typeof View>;

const BannerIcon = ({ className, children, ...props }: BannerIconProps) => {
  const variant = React.useContext(BannerContext);
  const DefaultIcon = BANNER_TONES[variant].icon;
  const hasChildren = children != null && children !== false;

  return (
    <View
      aria-hidden={true}
      className={cn("mt-0.5 shrink-0", className)}
      {...props}
    >
      {hasChildren ? (
        children
      ) : (
        <Icon as={DefaultIcon} aria-hidden={true} className="size-4" />
      )}
    </View>
  );
};

type BannerContentProps = React.ComponentProps<typeof View>;

const BannerContent = ({ className, ...props }: BannerContentProps) => (
  <View className={cn("min-w-0 flex-1 gap-0.5", className)} {...props} />
);

type BannerTitleProps = React.ComponentProps<typeof Text>;

const BannerTitle = ({ className, ...props }: BannerTitleProps) => (
  <Text className={cn("font-sans-semibold text-sm", className)} {...props} />
);

type BannerDescriptionProps = React.ComponentProps<typeof Text>;

const BannerDescription = ({ className, ...props }: BannerDescriptionProps) => (
  <Text
    className={cn("text-xs leading-5 text-foreground-secondary", className)}
    {...props}
  />
);

type BannerActionProps = React.ComponentProps<typeof View>;

const BannerAction = ({ className, ...props }: BannerActionProps) => (
  <View
    className={cn(
      "shrink-0 flex-row items-center gap-2 self-center",
      className,
    )}
    {...props}
  />
);

const bannerActionButtonVariants = cva(
  "min-h-8 flex-row items-center justify-center gap-1.5 rounded-lg border px-3 py-1 web:cursor-pointer web:transition-colors web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring web:disabled:pointer-events-none web:disabled:cursor-not-allowed web:motion-reduce:transition-none",
  {
    variants: {
      variant: {
        info: "",
        positive: "",
        warning: "",
        negative: "",
      },
      emphasis: {
        subtle: "",
        solid: "border-transparent",
      },
    },
    compoundVariants: [
      {
        variant: "info",
        emphasis: "subtle",
        className:
          "border-primary/35 bg-primary/15 active:bg-primary/25 web:hover:bg-primary/25",
      },
      {
        variant: "info",
        emphasis: "solid",
        className: "bg-primary active:opacity-90 web:hover:bg-ring",
      },
      {
        variant: "positive",
        emphasis: "subtle",
        className:
          "border-positive/35 bg-positive/15 active:bg-positive/25 web:hover:bg-positive/25",
      },
      {
        variant: "positive",
        emphasis: "solid",
        className: "bg-positive active:opacity-90 web:hover:opacity-90",
      },
      {
        variant: "warning",
        emphasis: "subtle",
        className:
          "border-warning/35 bg-warning/15 active:bg-warning/25 web:hover:bg-warning/25",
      },
      {
        variant: "warning",
        emphasis: "solid",
        className: "bg-chip-active active:opacity-90 web:hover:bg-foreground",
      },
      {
        variant: "negative",
        emphasis: "subtle",
        className:
          "border-negative/35 bg-negative/15 active:bg-negative/25 web:hover:bg-negative/25",
      },
      {
        variant: "negative",
        emphasis: "solid",
        className: "bg-destructive active:opacity-90 web:hover:brightness-110",
      },
    ],
    defaultVariants: {
      variant: DEFAULT_BANNER_VARIANT,
      emphasis: "subtle",
    },
  },
);

const bannerActionButtonTextVariants = cva(
  "font-sans-semibold text-xs leading-4",
  {
    variants: {
      variant: {
        info: "",
        positive: "",
        warning: "",
        negative: "",
      },
      emphasis: {
        subtle: "",
        solid: "",
      },
    },
    compoundVariants: [
      { variant: "info", emphasis: "subtle", className: "text-ring" },
      {
        variant: "info",
        emphasis: "solid",
        className: "text-primary-foreground",
      },
      { variant: "positive", emphasis: "subtle", className: "text-positive" },
      {
        variant: "positive",
        emphasis: "solid",
        className: "text-primary-foreground",
      },
      { variant: "warning", emphasis: "subtle", className: "text-warning" },
      {
        variant: "warning",
        emphasis: "solid",
        className: "text-chip-active-foreground",
      },
      { variant: "negative", emphasis: "subtle", className: "text-negative" },
      {
        variant: "negative",
        emphasis: "solid",
        className: "text-destructive-foreground",
      },
    ],
    defaultVariants: {
      variant: DEFAULT_BANNER_VARIANT,
      emphasis: "subtle",
    },
  },
);

type BannerActionEmphasis = NonNullable<
  VariantProps<typeof bannerActionButtonVariants>["emphasis"]
>;

type BannerActionButtonProps = React.ComponentProps<typeof Pressable> &
  Pick<VariantProps<typeof bannerActionButtonVariants>, "emphasis">;

const BannerActionButton = ({
  emphasis = "subtle",
  disabled,
  className,
  role = "button",
  ...props
}: BannerActionButtonProps) => {
  const variant = React.useContext(BannerContext);

  return (
    <TextClassContext.Provider
      value={bannerActionButtonTextVariants({ variant, emphasis })}
    >
      <Pressable
        role={role}
        disabled={disabled}
        hitSlop={6}
        className={cn(
          bannerActionButtonVariants({ variant, emphasis }),
          disabled && "opacity-50",
          className,
        )}
        {...props}
      />
    </TextClassContext.Provider>
  );
};

export {
  Banner,
  BannerAction,
  BannerActionButton,
  BannerContent,
  BannerDescription,
  BannerIcon,
  bannerTextVariants,
  BannerTitle,
  bannerVariants,
  type BannerActionButtonProps,
  type BannerActionEmphasis,
  type BannerActionProps,
  type BannerContentProps,
  type BannerDescriptionProps,
  type BannerIconProps,
  type BannerProps,
  type BannerTitleProps,
  type BannerVariant,
};
