const path = require('path');
const { getDefaultConfig } = require('@react-native/metro-config');
const { withMetroConfig } = require('react-native-monorepo-config');

const root = path.resolve(__dirname, '..');

/**
 * Metro configuration
 * https://facebook.github.io/metro/docs/configuration
 *
 * @type {import('metro-config').MetroConfig}
 */
const config = withMetroConfig(getDefaultConfig(__dirname), {
  root,
  dirname: __dirname,
  conditions: [
    'super-printer-core-source',
    'super-printer-escpos-source',
    'super-printer-hooks-source',
    'super-printer-sunmi-source',
    'super-printer-system-print-source',
    'super-printer-tcp-source',
    'super-printer-tspl-source',
  ],
});

module.exports = config;
