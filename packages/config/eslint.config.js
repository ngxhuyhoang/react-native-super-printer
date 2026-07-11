// @ts-check
const js = require('@eslint/js');
const tseslint = require('typescript-eslint');

/**
 * Shared flat ESLint config for every package in the monorepo.
 * Consumers: `module.exports = [...require('@super-printer/config/eslint.config.js'), { ...package-specific overrides }]`
 */
module.exports = tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    ignores: ['lib/**', 'nitrogen/**', 'node_modules/**', '**/*.d.ts'],
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // Node/CommonJS tooling scripts (eslint/prettier configs, codegen/lint
    // helper scripts) rather than RN application or library source.
    files: ['**/*.config.js', 'scripts/**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: {
        require: 'readonly',
        module: 'writable',
        exports: 'writable',
        __dirname: 'readonly',
        __filename: 'readonly',
        process: 'readonly',
        console: 'readonly',
      },
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
);
