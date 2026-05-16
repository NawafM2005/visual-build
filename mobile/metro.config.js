// Metro config for the Expo app inside the visualbuild monorepo.
// - Watches ../shared so hot-reload picks up edits to shared/categories etc.
// - Tells Metro to resolve modules from both mobile/node_modules and the
//   monorepo root's node_modules (in case anything is hoisted up).
// - Wraps the config with NativeWind so className strings get processed.
// See https://docs.expo.dev/guides/monorepos/

const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "..");

const config = getDefaultConfig(projectRoot);

config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];
config.resolver.disableHierarchicalLookup = true;

module.exports = withNativeWind(config, { input: "./global.css" });
