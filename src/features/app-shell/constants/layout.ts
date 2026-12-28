import type {
  ScreenPadding,
  ScreenPaddingInput,
} from "@/features/app-shell/models/layout";

const BOTTOM_NAV_HEIGHT = 60;
const BOTTOM_NAV_CONTENT_GAP = 34;
const BOTTOM_NAV_LABEL_LINE_HEIGHT = 16;
const COMPACT_TOP_OFFSET = 18;
const STANDALONE_BOTTOM_OFFSET = 24;
const DESKTOP_PADDING: ScreenPadding = {
  paddingTop: 28,
  paddingBottom: 64,
};

export const BOTTOM_NAV_BOTTOM_OFFSET = 10;
export const BOTTOM_FADE_BASE_HEIGHT = 94;

export const getBottomNavClearance = (
  bottomInset: number,
  fontScale = 1,
): number => {
  const safeBottom = Math.max(bottomInset, 0);
  const extraLabelHeight =
    fontScale > 1
      ? Math.ceil((fontScale - 1) * BOTTOM_NAV_LABEL_LINE_HEIGHT)
      : 0;
  return (
    BOTTOM_NAV_HEIGHT +
    BOTTOM_NAV_BOTTOM_OFFSET +
    BOTTOM_NAV_CONTENT_GAP +
    safeBottom +
    extraLabelHeight
  );
};

export const getScreenContentPadding = ({
  isDesktop,
  standalone,
  topInset,
  bottomInset,
  fontScale,
}: ScreenPaddingInput): ScreenPadding => {
  if (isDesktop) return DESKTOP_PADDING;

  const paddingTop = Math.max(topInset, 0) + COMPACT_TOP_OFFSET;
  if (standalone) {
    return {
      paddingTop,
      paddingBottom: Math.max(bottomInset, 0) + STANDALONE_BOTTOM_OFFSET,
    };
  }

  return {
    paddingTop,
    paddingBottom: getBottomNavClearance(bottomInset, fontScale),
  };
};
