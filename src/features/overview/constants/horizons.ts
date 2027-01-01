import type { HorizonPreset } from "@/features/overview/models/overview";

export const HORIZON_PRESETS: readonly HorizonPreset[] = [
  { months: 12, labelKey: "overview.chart.horizons.12" },
  { months: 18, labelKey: "overview.chart.horizons.18" },
  { months: 36, labelKey: "overview.chart.horizons.36" },
  { months: 60, labelKey: "overview.chart.horizons.60" },
];

export const URGENT_MATURITY_WINDOW_DAYS = 30;

export const PLOT_POINT_INSET = 10;
export const MOBILE_PLOT_BLEED = 16;
export const PLOT_HEIGHT = 240;
export const PLOT_PAD_TOP = 55;
export const PLOT_PAD_BOTTOM = 44;
export const PLOT_SCALE_TICK_SHIFT = PLOT_POINT_INSET * 2 + 4;

export const PLOT_X_LABEL_THINNING_WIDTH = 540;
export const PLOT_Y_TICK_THINNING_WIDTH = 320;
export const PLOT_Y_TICK_FRACTIONS = [0, 0.25, 0.5, 0.75, 1] as const;

export const PLOT_PULSE_BAR_WIDTH = 2.5;
export const PLOT_PULSE_MIN_HEIGHT = 3;
export const PLOT_PULSE_MAX_HEIGHT = 10;
export const PLOT_PULSE_BASELINE_OFFSET = 18;

export const PULSE_NONE = 0.32;
export const PULSE_PLANNED = 0.78;
export const PULSE_URGENT = 0.9;
