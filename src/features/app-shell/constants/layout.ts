export const SIDEBAR_WIDTH = 228;
export const BOTTOM_NAV_HEIGHT = 60;
export const BOTTOM_NAV_BOTTOM_OFFSET = 12;
export const BOTTOM_NAV_CONTENT_GAP = 28;
export const WORKSPACE_MAX_WIDTH = 1200;

export const getBottomNavClearance = (bottomInset: number): number =>
  BOTTOM_NAV_HEIGHT +
  Math.max(bottomInset, BOTTOM_NAV_BOTTOM_OFFSET) +
  BOTTOM_NAV_CONTENT_GAP;
