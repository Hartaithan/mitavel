import {
  BOTTOM_FADE_BASE_HEIGHT,
  BOTTOM_NAV_BOTTOM_OFFSET,
  getBottomNavClearance,
  getScreenContentPadding,
} from "@/features/app-shell/constants/layout";

describe("app-shell layout constants", () => {
  it("defines active bottom navigation layout metrics", () => {
    expect(BOTTOM_NAV_BOTTOM_OFFSET).toBe(10);
    expect(BOTTOM_FADE_BASE_HEIGHT).toBe(94);
  });

  it("computes bottom navigation clearance from dock, offset, gap, and safe inset", () => {
    expect(getBottomNavClearance(-4)).toBe(104);
    expect(getBottomNavClearance(0)).toBe(104);
    expect(getBottomNavClearance(8)).toBe(112);
    expect(getBottomNavClearance(34)).toBe(138);
  });

  it("expands bottom navigation clearance for enlarged font scales", () => {
    expect(getBottomNavClearance(0, 1)).toBe(104);
    expect(getBottomNavClearance(0, 1.5)).toBe(112);
    expect(getBottomNavClearance(34, 2)).toBe(154);
  });

  it("computes screen content padding for desktop, compact, and standalone layouts", () => {
    expect(
      getScreenContentPadding({
        isDesktop: true,
        standalone: false,
        topInset: 47,
        bottomInset: 34,
        fontScale: 1.5,
      }),
    ).toEqual({ paddingTop: 28, paddingBottom: 64 });

    expect(
      getScreenContentPadding({
        isDesktop: false,
        standalone: false,
        topInset: 47,
        bottomInset: 34,
        fontScale: 1.5,
      }),
    ).toEqual({ paddingTop: 65, paddingBottom: 146 });

    expect(
      getScreenContentPadding({
        isDesktop: false,
        standalone: true,
        topInset: 20,
        bottomInset: 16,
        fontScale: 1,
      }),
    ).toEqual({ paddingTop: 38, paddingBottom: 40 });
  });
});
