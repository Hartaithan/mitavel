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
import { View } from "react-native";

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
  "flex-row items-start gap-3 rounded-inset border p-3.5",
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

const Banner = ({ className, variant, ...props }: BannerProps) => {
  const resolvedVariant: BannerVariant = variant ?? DEFAULT_BANNER_VARIANT;
  return (
    <BannerContext.Provider value={resolvedVariant}>
      <TextClassContext.Provider
        value={bannerTextVariants({ variant: resolvedVariant })}
      >
        <View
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
    <View className={cn("mt-0.5 shrink-0", className)} {...props}>
      {hasChildren ? children : <Icon as={DefaultIcon} className="size-4" />}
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

export {
  Banner,
  BannerAction,
  BannerContent,
  BannerDescription,
  BannerIcon,
  bannerTextVariants,
  BannerTitle,
  bannerVariants,
  type BannerActionProps,
  type BannerContentProps,
  type BannerDescriptionProps,
  type BannerIconProps,
  type BannerProps,
  type BannerTitleProps,
  type BannerVariant,
};
