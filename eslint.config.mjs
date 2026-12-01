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
            'src/screenplay/contract/*.generated.ts',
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
        // Layer rules: a spec speaks business. Each Gherkin step calls steps; no tasks, questions, assertions, HTTP, SQL or contract.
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
                        { name: '@serenity-js/assertions', message: 'Assertions live in the steps (src/screenplay/steps).' },
                    ],
                    patterns: [
                        {
                            group: ['**/interactions/**', '**/contract/**', '**/database/**', '**/abilities/**'],
                            message: 'A spec uses only steps (src/screenplay/steps).',
                        },
                        {
                            group: [
                                '**/screenplay/tasks',
                                '**/screenplay/tasks/**',
                                '**/screenplay/questions',
                                '**/screenplay/questions/**',
                                '**/screenplay/support',
                                '**/screenplay/support/**',
                                '**/api/schemas',
                                '**/api/schemas/**',
                            ],
                            message: 'A Gherkin step calls steps (src/screenplay/steps); tasks, questions and assertions go inside them.',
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
                    message: 'Paths come from src/api/paths.ts, inside the tasks.',
                },
            ],
        },
    },
);
