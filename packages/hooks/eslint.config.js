// @ts-check
const reactHooks = require('eslint-plugin-react-hooks');

/**
 * The only package in this monorepo that touches React Hooks directly, so
 * `rules-of-hooks`/`exhaustive-deps` linting is added locally here rather than
 * in the shared `@super-printer/config` flat config every other package uses.
 */
module.exports = [
  ...require('@super-printer/config/eslint.config.js'),
  reactHooks.configs['recommended-latest'],
];
