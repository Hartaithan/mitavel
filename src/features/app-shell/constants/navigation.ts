import type { TranslationKey } from "@/i18n/models/translation";

export type AppNavDestinationId =
  "overview" | "portfolio" | "maturities" | "settings";

export type AppNavIconName =
  "layout-grid" | "wallet" | "calendar-clock" | "sliders-horizontal";

export type AppNavHref = "/" | "/portfolio" | "/maturities" | "/settings";

export interface AppNavItem {
  readonly id: AppNavDestinationId;
  readonly href: AppNavHref;
  readonly labelKey: Extract<TranslationKey, `nav.${string}`>;
  readonly icon: AppNavIconName;
}

export const APP_NAV_ITEMS: readonly AppNavItem[] = Object.freeze([
  Object.freeze({
    id: "overview",
    href: "/",
    labelKey: "nav.overview",
    icon: "layout-grid",
  }),
  Object.freeze({
    id: "portfolio",
    href: "/portfolio",
    labelKey: "nav.portfolio",
    icon: "wallet",
  }),
  Object.freeze({
    id: "maturities",
    href: "/maturities",
    labelKey: "nav.maturities",
    icon: "calendar-clock",
  }),
  Object.freeze({
    id: "settings",
    href: "/settings",
    labelKey: "nav.settings",
    icon: "sliders-horizontal",
  }),
]);
