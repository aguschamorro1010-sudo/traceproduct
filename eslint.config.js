import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const layer = (files, forbidden, message) => ({
  files,
  rules: {
    'no-restricted-imports': ['error', { patterns: [{ group: forbidden, message }] }],
  },
});

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/.next/**',
      '**/next-env.d.ts',
      '**/storybook-static/**',
      '.tools/**',
      '.data/**',
      '**/test-results/**',
      '**/playwright-report/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // Used where the type system cannot see an invariant that the code or SQL guarantees.
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-extraneous-class': 'off',
    },
  },
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: {
      globals: {
        process: 'readonly',
        console: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        URL: 'readonly',
      },
    },
  },
  { files: ['**/*.test.ts', '**/test/**'], rules: { '@typescript-eslint/no-explicit-any': 'off' } },
  { files: ['{packages/ui,apps/web}/**/*.{ts,tsx}'], ...reactHooks.configs.flat.recommended },
  // The architecture is checked, not only documented.
  layer(
    ['packages/domain/src/**/*.ts'],
    ['@nestjs/*', 'pg', 'react', 'bullmq', '@traceproduct/*', 'node:*'],
    'The domain has no dependencies.',
  ),
  layer(
    ['apps/api/src/modules/*/domain/**/*.ts'],
    [
      '@nestjs/*',
      'pg',
      'bullmq',
      '**/infrastructure/**',
      '**/presentation/**',
      '**/application/**',
    ],
    'The domain layer does not depend on outer layers.',
  ),
  layer(
    ['apps/api/src/modules/*/application/**/*.ts'],
    ['@nestjs/*', 'pg', 'bullmq', '**/infrastructure/**', '**/presentation/**'],
    'Use cases depend on interfaces, not on adapters or the framework.',
  ),
);
