/**
 * The **only** extension of `@serenity-js/playwright-test`'s `test`. Specs
 * import `describe`, `it` and the hooks from here, never from
 * `@playwright/test`.
 *
 * - `databases`: one client per database and per worker, closed in the teardown.
 * - `axios`: `baseURL` from `env.ts`, lossless JSON (amounts keep all their
 *   digits) and `validateStatus: () => true` (the tasks verify the statuses,
 *   not axios).
 * - `actors`: an **API-only** cast. Serenity/JS's default gives each actor
 *   `BrowseTheWebWithPlaywright`, which opens a page per test.
 * - `browser`: a stand-in. Serenity/JS asks for the worker's browser only to
 *   tag the report with its version; without this it would launch a Chromium
 *   per worker in a suite that never opens a page.
 */
import { Cast, TakeNotes } from '@serenity-js/core';
import { test as base } from '@serenity-js/playwright-test';
import { CallAnApi } from '@serenity-js/rest';
import axios from 'axios';
import type { Browser } from '@playwright/test';

import { env } from './config/env';
import { closeDatabases, type Databases, openDatabases } from './database';
import { QueryDatabase } from './screenplay/abilities/QueryDatabase';
import { parseJsonLosslessly } from './screenplay/interactions/json';
import type { SessionNotes } from './screenplay/notes/SessionNotes';

interface WorkerFixtures {
    databases: Databases;
}

/** The only thing Serenity/JS asks the browser: its version, for the report tag. */
const noBrowser = { version: (): string => 'no browser (API)' } as unknown as Browser;

export const test = base.extend<object, WorkerFixtures>({
    browser: [
        // eslint-disable-next-line no-empty-pattern
        async ({}, use) => {
            await use(noBrowser);
        },
        { scope: 'worker' },
    ],

    databases: [
        // eslint-disable-next-line no-empty-pattern
        async ({}, use, workerInfo) => {
            const databases = openDatabases(workerInfo.workerIndex);
            await use(databases);
            await closeDatabases(databases);
        },
        { scope: 'worker' },
    ],

    axios: async ({ baseURL }, use) => {
        await use(
            axios.create({
                baseURL: baseURL ?? env.baseUrl,
                transformResponse: [parseJsonLosslessly],
                validateStatus: () => true,
                timeout: env.timeouts.request,
            }),
        );
    },

    actors: async ({ axios: client, databases }, use) => {
        await use(
            Cast.where((actor) =>
                actor.whoCan(
                    CallAnApi.using(client),
                    QueryDatabase.using(databases),
                    TakeNotes.usingAnEmptyNotepad<SessionNotes>(),
                ),
            ),
        );
    },
});

// Playwright Test's API is designed to be destructured (`test.describe`, `test.afterEach`).
// eslint-disable-next-line @typescript-eslint/unbound-method
export const { describe, afterEach, beforeEach } = test;
export const it = test;
