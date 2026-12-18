const { getDefaultConfig } = require("expo/metro-config");
const { withUniwindConfig } = require("uniwind/metro");
const { composeMetroConfig } = require("./config/metro/middleware");
const { withSqliteWebConfig } = require("./config/metro/sqlite-web");

/** @type {import("expo/metro-config").MetroConfig} */
module.exports = composeMetroConfig(
  getDefaultConfig(__dirname),
  (config) =>
    withUniwindConfig(config, {
      cssEntryFile: "./src/global.css",
      dtsFile: "./src/uniwind-types.d.ts",
    }),
  withSqliteWebConfig,
);
