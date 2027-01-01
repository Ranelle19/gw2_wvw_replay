import js from '@eslint/js';
import solid from 'eslint-plugin-solid/configs/v2';
import globals from 'globals';
import ts from 'typescript-eslint';

const TS = ['**/*.ts', '**/*.tsx'];

export default [
  { ignores: ['dist/', 'tools/map-extract/'] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2024, sourceType: 'module' },
    rules: {
      curly: ['error', 'multi-line'],
      'one-var': ['error', 'never'],
      'prefer-const': ['error', { destructuring: 'all' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
    },
  },
  // tsc already reports undefined and unused names
  { files: TS, languageOptions: { parser: ts.parser }, rules: { 'no-undef': 'off', 'no-unused-vars': 'off' } },
  { ...solid, files: TS },
  { files: ['src/js/**'], languageOptions: { globals: globals.browser } },
  // the log parser also runs in Node (tools/replay-parse.mjs)
  { files: ['src/js/core/**'], languageOptions: { globals: globals['shared-node-browser'] } },
  { files: ['tools/**', 'test/**', '*.js'], languageOptions: { globals: globals.node } },
  // runs partly inside the page
  { files: ['test/smoke.mjs'], languageOptions: { globals: globals.browser } },
];
