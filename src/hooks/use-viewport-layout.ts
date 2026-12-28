import { useWindowDimensions } from "react-native";

import {
  COMPACT_BREAKPOINT,
  DESKTOP_BREAKPOINT,
  TABLET_BREAKPOINT,
  WIDE_DESKTOP_BREAKPOINT,
} from "@/constants/breakpoints";

export type ViewportTier = "mobile" | "tablet" | "desktop" | "wide-desktop";

export interface ViewportLayout {
  readonly width: number;
  readonly tier: ViewportTier;
  readonly isCompact: boolean;
  readonly isMobile: boolean;
  readonly isTablet: boolean;
  readonly isDesktop: boolean;
  readonly isWideDesktop: boolean;
}

const getViewportTier = (width: number): ViewportTier => {
  if (width >= WIDE_DESKTOP_BREAKPOINT) return "wide-desktop";
  if (width >= DESKTOP_BREAKPOINT) return "desktop";
  if (width >= TABLET_BREAKPOINT) return "tablet";
  return "mobile";
};

export const getViewportLayout = (width: number): ViewportLayout => {
  const tier = getViewportTier(width);
  const isWideDesktop = tier === "wide-desktop";
  return {
    width,
    tier,
    isCompact: width < COMPACT_BREAKPOINT,
    isMobile: tier === "mobile",
    isTablet: tier === "tablet",
    isDesktop: tier === "desktop" || isWideDesktop,
    isWideDesktop,
  };
};

export const useViewportLayout = (): ViewportLayout => {
  const { width } = useWindowDimensions();
  return getViewportLayout(width);
};
