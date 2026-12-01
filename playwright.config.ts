/**
 * Playwright Test runs the suite; Serenity/JS adds Screenplay and its HTML report.
 *
 * Two projects, because all scenarios share one database:
 *
 * - `api`: the bulk, in parallel. Each scenario creates its own user and
 *   asserts only on its own data, so order doesn't matter.
 * - `api-serial`: the `*.serial.spec.ts` files, which touch the API's global
 *   state (clock, market, frozen prices, reset). A single worker and **after**
 *   `api` (`dependencies`), so they never mix with the rest.
 *
 * Passing `--reporter=…` on the command line replaces the reporters here, and
 * then the Serenity/JS report is not generated.
 */
import { defineConfig } from '@playwright/test';
import type { SerenityFixtures, SerenityWorkerFixtures } from '@serenity-js/playwright-test';

import { env } from './src/config/env';

const SERIAL = /.*\.serial\.spec\.ts$/;

export default defineConfig<SerenityFixtures, SerenityWorkerFixtures>({
    testDir: './spec',
    outputDir: './test-results',
    globalSetup: './src/global-setup.ts',
    fullyParallel: true,
    forbidOnly: env.isCI,
    retries: env.isCI ? 1 : 0,
    workers: env.workers,
    timeout: env.timeouts.scenario,

    reporter: [
        ['line'],
        ['html', { open: 'never' }],
        [
            '@serenity-js/playwright-test',
            {
                crew: [
                    '@serenity-js/console-reporter',
                    // The Serenity/JS HTML report: a self-contained `index.html` generated
                    // by the run itself. It needs neither Java nor the Serenity BDD CLI.
                    [
                        '@serenity-js/html-reporter',
                        {
                            outputDirectory: './reports/serenity-js',
                            specDirectory: './spec',
                            title: 'MILA Invest · API',
                            // How many runs it accumulates (`REPORT_HISTORY`, 5 by default).
                            // Without a limit `data.js` grows forever. `npm run clean` resets it.
                            maxHistory: env.reportHistory,
                        },
                    ],
                ],
            },
        ],
    ],

    use: {
        baseURL: env.baseUrl,
        defaultActorName: 'Licho',
        // API only: no photographer (it needs a page). The report includes the
        // requests and responses of each `Send`.
        crew: [],
    },

    projects: [
        {
            name: 'api',
            testIgnore: SERIAL,
        },
        {
            name: 'api-serial',
            testMatch: SERIAL,
            workers: 1,
            fullyParallel: false,
            dependencies: ['api'],
        },
    ],
});
