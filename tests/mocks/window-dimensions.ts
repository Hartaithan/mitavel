interface WindowDimensionsSize {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly fontScale: number;
}

const DEFAULT_WINDOW_DIMENSIONS: WindowDimensionsSize = {
  width: 390,
  height: 844,
  scale: 3,
  fontScale: 1,
};

export const createWindowSize = (
  overrides: Partial<WindowDimensionsSize> = {},
): WindowDimensionsSize => ({
  ...DEFAULT_WINDOW_DIMENSIONS,
  ...overrides,
});

export const createWindowDimensionsMock = (
  getDimensions: () => WindowDimensionsSize,
) => ({
  __esModule: true,
  default: () => getDimensions(),
});
