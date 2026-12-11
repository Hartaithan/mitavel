import { getViewportLayout } from "@/hooks/use-viewport-layout";

describe("getViewportLayout", () => {
  it.each([0, 390, 767])("classifies width %i as mobile", (width) => {
    expect(getViewportLayout(width)).toEqual({
      width,
      tier: "mobile",
      isMobile: true,
      isTablet: false,
      isDesktop: false,
    });
  });

  it.each([768, 900, 1023])("classifies width %i as tablet", (width) => {
    expect(getViewportLayout(width)).toEqual({
      width,
      tier: "tablet",
      isMobile: false,
      isTablet: true,
      isDesktop: false,
    });
  });

  it.each([1024, 1440])("classifies width %i as desktop", (width) => {
    expect(getViewportLayout(width)).toEqual({
      width,
      tier: "desktop",
      isMobile: false,
      isTablet: false,
      isDesktop: true,
    });
  });
});
