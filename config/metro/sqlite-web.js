// register wasm as a metro asset extension for sql.js web builds
/**
 * @param {import("expo/metro-config").MetroConfig} config
 * @returns {import("expo/metro-config").MetroConfig}
 */
const withSqliteWebConfig = (config) => {
  const currentAssetExts = config.resolver?.assetExts ?? [];
  const assetExts = currentAssetExts.includes("wasm")
    ? currentAssetExts
    : [...currentAssetExts, "wasm"];

  return {
    ...config,
    resolver: {
      ...config.resolver,
      assetExts,
    },
  };
};

module.exports = {
  withSqliteWebConfig,
};
