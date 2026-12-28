import { useThemeColor } from "@/hooks/use-theme-color";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { type FC, type ReactNode } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

const BRAND_VARIABLES = ["--color-primary", "--color-ring"] as const;

type BrandMarkSize = "sm" | "md" | "lg";
type BrandMarkOrientation = "vertical" | "horizontal";

interface LogoDimensions {
  readonly width: number;
  readonly height: number;
}

const LOGO_DIMENSIONS: Readonly<Record<BrandMarkSize, LogoDimensions>> = {
  sm: { width: 28, height: 24 },
  md: { width: 36, height: 31 },
  lg: { width: 48, height: 41 },
};

const ORIENTATION_CLASSES: Readonly<Record<BrandMarkOrientation, string>> = {
  vertical: "flex-col items-center gap-1",
  horizontal: "flex-row items-center gap-2.5",
};

interface BrandMarkLogoProps {
  readonly size?: BrandMarkSize;
  readonly className?: string;
}

const BrandMarkLogo: FC<BrandMarkLogoProps> = ({ size = "md", className }) => {
  // svg path fill requires resolved color strings on native
  const [primaryColor, ringColor] = useThemeColor(BRAND_VARIABLES);

  if (!primaryColor || !ringColor) return null;

  const { width, height } = LOGO_DIMENSIONS[size];

  return (
    <View
      testID="brand-mark-logo"
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className={className}
      aria-hidden
    >
      <Svg width={width} height={height} viewBox="0 0 42 36" fill="none">
        <Path d="M1 30 12 5h8L9 30Z" fill={primaryColor} />
        <Path d="M14 30 25 5h8L22 30Z" fill={ringColor} />
        <Path d="m27 30 7-16 7 16Z" fill={primaryColor} />
      </Svg>
    </View>
  );
};

interface BrandMarkWordmarkProps {
  readonly className?: string;
  readonly children?: ReactNode;
}

const BrandMarkWordmark: FC<BrandMarkWordmarkProps> = ({
  className,
  children = "Mitavel",
}) => (
  <Text
    className={cn(
      "font-sans-semibold text-[15px] tracking-tight text-foreground",
      className,
    )}
  >
    {children}
  </Text>
);

interface BrandMarkProps {
  readonly orientation?: BrandMarkOrientation;
  readonly size?: BrandMarkSize;
  readonly showLogo?: boolean;
  readonly showWordmark?: boolean;
  readonly className?: string;
  readonly children?: ReactNode;
}

const BrandMark: FC<BrandMarkProps> = ({
  orientation = "vertical",
  showWordmark = true,
  showLogo = true,
  size = "md",
  className,
  children,
}) => (
  <View
    testID="brand-mark"
    className={cn(ORIENTATION_CLASSES[orientation], className)}
  >
    {children !== undefined ? (
      children
    ) : (
      <>
        {showLogo && <BrandMarkLogo size={size} />}
        {showWordmark && <BrandMarkWordmark />}
      </>
    )}
  </View>
);

export { BrandMark, BrandMarkLogo, BrandMarkWordmark };
