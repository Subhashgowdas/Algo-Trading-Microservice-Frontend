import nextVitals from 'eslint-config-next/core-web-vitals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['.next/**', 'next-env.d.ts', '*.config.*', 'test/**'] },
  ...nextVitals,
  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      eqeqeq: ['error', 'always'],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      // Client code must not reach server modules (tokens, Redis); 'server-only' also fails the build.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@/server/*'], message: 'Server code: import it only from server files.' },
          ],
        },
      ],
    },
  },
  {
    // Server files may use server modules.
    files: [
      'src/server/**',
      'src/app/**/page.tsx',
      'src/app/**/layout.tsx',
      'src/app/**/actions.ts',
      'src/app/actions/**',
      'src/app/api/**',
      'src/proxy.ts',
    ],
    rules: { 'no-restricted-imports': 'off' },
  },
);
