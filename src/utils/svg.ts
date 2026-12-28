export const toSvgId = (prefix: string, rawId: string): string =>
  `${prefix}-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
