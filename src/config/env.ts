/**
 * Suite configuration. **The only place that reads `process.env`.**
 *
 * | Variable | Default | What for |
 * |---|---|---|
 * | `BASE_URL` | `http://localhost:8000` | where the API under test responds |
 * | `DATABASE_URL` | `postgres://mila:mila@localhost:5433/mila` | the API's database (the compose one, **never** the one on 5432) |
 * | `MILA_API_PATH` | `../mila-invest-api` | the API repo, for `contract:sync` |
 * | `WORKERS` | half the cores | workers of the parallel project |
 * | `REPORT_HISTORY` | `5` | runs the Serenity/JS report accumulates (`1` = only the latest) |
 * | `CI` | unset | enables one retry and forbids `.only` |
 *
 * A `.env` at the repo root overrides the defaults (see `.env.example`).
 */
import path from 'node:path';

import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const read = (name: string, fallback: string): string => {
    const value = process.env[name];
    return value === undefined || value === '' ? fallback : value;
};

const readOptionalNumber = (name: string): number | undefined => {
    const raw = process.env[name];
    if (raw === undefined || raw === '') return undefined;
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 1) {
        throw new Error(`${name} must be a positive integer (got "${raw}")`);
    }
    return value;
};

export const env = {
    /** Base URL of the API under test, without `/api/v1` (the paths in `Paths` already include it). */
    baseUrl: read('BASE_URL', 'http://localhost:8000'),

    /** The API's database: the suite only reads it, with a read-only session. */
    databaseUrl: read('DATABASE_URL', 'postgres://mila:mila@localhost:5433/mila'),

    /** Root of the `mila-invest-api` repo, relative to this repo's root or absolute. */
    milaApiPath: read('MILA_API_PATH', '../mila-invest-api'),

    /** Workers of the parallel project; if unset, Playwright decides. */
    workers: readOptionalNumber('WORKERS'),

    /**
     * Runs the Serenity/JS report keeps (`maxHistory`). `1` shows only the
     * latest; with 5 or more the report can classify consistency (flaky,
     * degraded…), because it uses a five-run window.
     */
    reportHistory: readOptionalNumber('REPORT_HISTORY') ?? 5,

    /** `true` inside CI. */
    isCI: Boolean(process.env.CI),

    /** Timeouts, in milliseconds. There are no fixed waits: these are ceilings. */
    timeouts: {
        /** Ceiling for each scenario. */
        scenario: 30_000,
        /** Ceiling for each HTTP request. */
        request: 10_000,
        /** Ceiling for the `/health` check before starting. */
        health: 10_000,
    },
} as const;
