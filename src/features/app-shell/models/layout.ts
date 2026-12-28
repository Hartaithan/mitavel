export type HeaderForecastContextVariant = "inline" | "stacked";

export interface ScreenPaddingInput {
  readonly isDesktop: boolean;
  readonly standalone: boolean;
  readonly topInset: number;
  readonly bottomInset: number;
  readonly fontScale: number;
}

export interface ScreenPadding {
  readonly paddingTop: number;
  readonly paddingBottom: number;
}
