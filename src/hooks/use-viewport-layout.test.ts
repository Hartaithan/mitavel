import { getViewportLayout } from "@/hooks/use-viewport-layout";

describe("getViewportLayout", () => {
  it.each([0, 390, 767])("classifies width %i as mobile", (width) => {
    expect(getViewportLayout(width)).toEqual({
      width,
      tier: "mobile",
      isMobile: true,
      isTablet: false,
      isDesktop: false,
      isWideDesktop: false,
    });
  });

  it.each([768, 900, 1023])("classifies width %i as tablet", (width) => {
    expect(getViewportLayout(width)).toEqual({
      width,
      tier: "tablet",
      isMobile: false,
      isTablet: true,
      isDesktop: false,
      isWideDesktop: false,
    });
  });

  it.each([1024, 1279])("classifies width %i as standard desktop", (width) => {
    expect(getViewportLayout(width)).toEqual({
      width,
      tier: "desktop",
      isMobile: false,
      isTablet: false,
      isDesktop: true,
      isWideDesktop: false,
    });
  });

  it.each([1280, 1440])("classifies width %i as wide desktop", (width) => {
    expect(getViewportLayout(width)).toEqual({
      width,
      tier: "wide-desktop",
      isMobile: false,
      isTablet: false,
      isDesktop: true,
      isWideDesktop: true,
    });
  });
});
