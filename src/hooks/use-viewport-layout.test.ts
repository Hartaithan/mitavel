import { getViewportLayout } from "@/hooks/use-viewport-layout";

describe("getViewportLayout", () => {
  it.each([0, 390, 639])("classifies width %i as compact mobile", (width) => {
    expect(getViewportLayout(width)).toEqual({
      width,
      tier: "mobile",
      isCompact: true,
      isMobile: true,
      isTablet: false,
      isDesktop: false,
      isWideDesktop: false,
    });
  });

  it.each([640, 767])("classifies width %i as wide mobile", (width) => {
    expect(getViewportLayout(width)).toEqual({
      width,
      tier: "mobile",
      isCompact: false,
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
      isCompact: false,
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
      isCompact: false,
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
      isCompact: false,
      isMobile: false,
      isTablet: false,
      isDesktop: true,
      isWideDesktop: true,
    });
  });
});
