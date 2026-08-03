const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Block protobufjs temp directories from module resolution.
// Firebase's protobufjs dep creates/removes _tmp_ dirs during loading;
// Metro's FallbackWatcher throws ENOENT when it tries to watch them.
config.resolver.blockList = [
  /node_modules[/\\]@protobufjs[/\\]fetch_tmp.*/,
  /node_modules[/\\]protobufjs[/\\].*_tmp_.*/,
];

// Allow xlsx files as static assets (for bulk-upload template download).
config.resolver.assetExts = [
  ...(config.resolver.assetExts ?? []),
  'xlsx',
];

module.exports = config;
