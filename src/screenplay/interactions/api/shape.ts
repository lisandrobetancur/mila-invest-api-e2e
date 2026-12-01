import { Ensure, equals } from '@serenity-js/assertions';
import { type Activity, Question } from '@serenity-js/core';
import { LastResponse } from '@serenity-js/rest';

import { ApiErrorSchema } from '../../../api/schemas/ApiErrorSchema';
import { violationsOf } from '../../questions/api/Contract';
import type { ExpectedShape } from './CallSpec';

/**
 * The contract violations of the last response, one line per field: against
 * the expected schema when the API answered the expected success status,
 * against `Problem` when it answered an error, and none otherwise.
 */
const contractViolations = (path: string, expected: ExpectedShape | undefined) =>
    Question.about(`the contract violations in the response of ${path}`, async (actor) => {
        const status = await actor.answer(LastResponse.status());
        if (expected !== undefined && status === expected.status) {
            return actor.answer(violationsOf(expected.schema, `the response of ${path}`));
        }
        if (status > 399) return actor.answer(violationsOf(ApiErrorSchema, 'Problem'));
        return [];
    });

/** After each call, a single check: the body satisfies its contract (the success schema, or `Problem` on an error). */
export const validateShape = (path: string, expected: ExpectedShape | undefined): Activity =>
    Ensure.that(contractViolations(path, expected), equals([]));
