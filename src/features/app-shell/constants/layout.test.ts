import {
  BOTTOM_NAV_BOTTOM_OFFSET,
  BOTTOM_NAV_CONTENT_GAP,
  BOTTOM_NAV_HEIGHT,
  getBottomNavClearance,
  SIDEBAR_WIDTH,
  WORKSPACE_MAX_WIDTH,
} from "@/features/app-shell/constants/layout";

describe("app-shell layout constants", () => {
  it("defines expected shell layout dimensions", () => {
    expect(SIDEBAR_WIDTH).toBe(228);
    expect(BOTTOM_NAV_HEIGHT).toBe(60);
    expect(BOTTOM_NAV_BOTTOM_OFFSET).toBe(12);
    expect(BOTTOM_NAV_CONTENT_GAP).toBe(28);
    expect(WORKSPACE_MAX_WIDTH).toBe(1200);
  });

  it("computes bottom navigation clearance with minimum bottom offset", () => {
    expect(getBottomNavClearance(-4)).toBe(100);
    expect(getBottomNavClearance(0)).toBe(100);
    expect(getBottomNavClearance(8)).toBe(100);
    expect(getBottomNavClearance(12)).toBe(100);
    expect(getBottomNavClearance(34)).toBe(122);
  });
});
