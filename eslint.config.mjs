/* ESLint flat config (P1-2 Lint/CI). TS-aware recommended rules; the repo is
   strict on types already (tsc --noEmit), so lint focuses on correctness and
   unused code rather than style. */
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      '.data/**',
      'backups/**',
      'ui-prototype/**',
      '.chrome-shot/**',
      '.workbuddy/**',
      '**/*.test.ts',
      // FI-0：新前端有自己的工具链（Tailwind v4 / 自带 tsc lint），
      // 不纳入根 ESLint，避免两套规则互相打架。见 FRONTEND_INTEGRATION_PLAN.md。
      'frontend/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_', ignoreRestSiblings: true }],
      '@typescript-eslint/no-explicit-any': 'off',
      'no-empty': ['error', { allowEmptyCatch: true }],
      '@typescript-eslint/no-unused-expressions': ['error', { allowShortCircuit: true, allowTernary: true }],
    },
  },
);
