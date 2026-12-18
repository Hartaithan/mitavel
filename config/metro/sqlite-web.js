const { composeServerMiddlewares } = require("./middleware");

const CROSS_ORIGIN_ISOLATION_HEADERS = Object.freeze({
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
});

/**
 * @param {Readonly<Record<string, string>>} headers
 */
const createHeadersMiddleware = (headers) => (_req, res, next) => {
  if (!res.headersSent) {
    for (const [key, value] of Object.entries(headers)) {
      res.setHeader(key, value);
    }
  }
  return next();
};

/**
 * @param {import("expo/metro-config").MetroConfig} config
 * @returns {import("expo/metro-config").MetroConfig}
 */
const withSqliteWebConfig = (config) => {
  const currentAssetExts = config.resolver?.assetExts ?? [];
  const assetExts = currentAssetExts.includes("wasm")
    ? currentAssetExts
    : [...currentAssetExts, "wasm"];

  const nextConfig = {
    ...config,
    resolver: {
      ...config.resolver,
      assetExts,
    },
  };

  return composeServerMiddlewares(nextConfig, [
    createHeadersMiddleware(CROSS_ORIGIN_ISOLATION_HEADERS),
  ]);
};

module.exports = {
  CROSS_ORIGIN_ISOLATION_HEADERS,
  createHeadersMiddleware,
  withSqliteWebConfig,
};
