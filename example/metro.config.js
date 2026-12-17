// Runs the example against the library's source in .. with one copy of React.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const library = path.resolve(__dirname, '..');
const config = getDefaultConfig(__dirname);

config.watchFolders = [library];
// Shared packages always come from the example, never from the library's own node_modules.
const shared = [
  'react',
  'react-dom',
  'react-native',
  'react-native-web',
  'react-hook-form',
  'ajv',
  'ajv-formats',
];
config.resolver.blockList = shared.map(
  (name) =>
    new RegExp(`${path.join(library, 'node_modules', name).replace(/[/\\]/g, '[/\\\\]')}[/\\\\].*`),
);
config.resolver.nodeModulesPaths = [path.join(__dirname, 'node_modules')];
config.resolver.extraNodeModules = {
  'react-native-dynamic-json-form': path.join(library, 'src'),
};

module.exports = config;
