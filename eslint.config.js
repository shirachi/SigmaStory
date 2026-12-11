import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import noComments from './eslint-rules/no-comments.js';
import { simulationImportLimits } from './eslint-rules/layer-boundaries.js';

export default tseslint.config(
  {
    files: ['src/**/*.ts'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    plugins: { sigma: { rules: { 'no-comments': noComments } } },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      'sigma/no-comments': 'error',
      'no-unreachable': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
    },
  },
  {
    files: ['src/sim/**/*.ts', 'src/data/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', simulationImportLimits] },
  },
);
