import type { Expectation } from '@serenity-js/core';

/**
 * The expectation on a response body that a task receives as
 * `expectedResponse`: `hasFields({ … })`, `property(…)`, `and(…)`.
 *
 * It's `any` on purpose: the same task serves the happy path and an error,
 * and each has a different body.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ExpectedResponse = Expectation<any>;

/** The same for a database row: the `expectedRecord` of the `Verify…InDatabase` tasks. */
export type ExpectedRecord = ExpectedResponse;
