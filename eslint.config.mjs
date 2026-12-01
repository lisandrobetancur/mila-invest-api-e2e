// @ts-check
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
    {
        ignores: [
            'node_modules/**',
            'reports/**',
            'playwright-report/**',
            'test-results/**',
            'src/screenplay/contract/contract.generated.ts',
        ],
    },
    eslint.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked,
    {
        languageOptions: {
            parserOptions: {
                projectService: {
                    allowDefaultProject: ['eslint.config.mjs'],
                },
                tsconfigRootDir: import.meta.dirname,
            },
        },
        rules: {
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
            '@typescript-eslint/no-floating-promises': 'error',
            // Nobody but env.ts reads the environment configuration.
            'no-restricted-properties': [
                'error',
                { object: 'process', property: 'env', message: 'Configuration is only read in src/config/env.ts.' },
            ],
        },
    },
    {
        files: ['src/config/env.ts'],
        rules: { 'no-restricted-properties': 'off' },
    },
    {
        // Layer rules: a spec speaks business. No HTTP, SQL or contract.
        files: ['spec/**/*.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: [
                        { name: '@playwright/test', message: 'describe/it come from src/fixtures.ts.' },
                        { name: '@serenity-js/rest', message: 'Requests are sent by the tasks (src/screenplay/tasks).' },
                        { name: 'axios', message: 'Requests are sent by the tasks (src/screenplay/tasks).' },
                        { name: 'pg', message: 'The database is read with questions (src/screenplay/questions/db).' },
                    ],
                    patterns: [
                        {
                            group: ['**/interactions/**', '**/contract/**', '**/database/**', '**/abilities/**'],
                            message: 'A spec uses only tasks and questions.',
                        },
                    ],
                },
            ],
            'no-restricted-syntax': [
                'error',
                {
                    selector: 'Literal[value=/\\b(select|insert|update|delete)\\b[\\s\\S]*\\b(from|into|set)\\b/i]',
                    message: 'SQL lives in src/screenplay/questions/db.',
                },
                {
                    selector: 'Literal[value=/^\\/api\\//]',
                    message: 'Paths come from the contract, inside the tasks.',
                },
            ],
        },
    },
);
