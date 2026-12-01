import { Question, type QuestionAdapter } from '@serenity-js/core';
import { LastResponse } from '@serenity-js/rest';

import { type ErrorCode, Schemas } from '../../contract/contract.generated';
import type { StatusCode } from '../../support';

/**
 * The HTTP status of each error code (table §7.3 of
 * `mila-invest-api/docs/api-contract.md`). The OpenAPI declares the codes but
 * doesn't tie them to a status: if the API changes one, change it here.
 */
export const StatusOfErrorCode: Readonly<Record<ErrorCode, StatusCode>> = {
    VALIDATION_ERROR: 422,
    AUTH_INVALID_CREDENTIALS: 401,
    AUTH_EMAIL_TAKEN: 409,
    AUTH_DOCUMENT_TAKEN: 409,
    AUTH_TOKEN_EXPIRED: 401,
    AUTH_TOKEN_INVALID: 401,
    AUTH_REFRESH_INVALID: 401,
    INSUFFICIENT_FUNDS: 422,
    INSUFFICIENT_POSITION: 422,
    MARKET_CLOSED: 422,
    INSTRUMENT_NOT_FOUND: 404,
    ORDER_NOT_FOUND: 404,
    IDEMPOTENCY_CONFLICT: 409,
    RATE_LIMITED: 429,
    NOT_FOUND: 404,
    PAYLOAD_TOO_LARGE: 413,
    INTERNAL_ERROR: 500,
};

const problem = () =>
    Question.about('the API error', async (actor) => Schemas.Problem.parse(await actor.answer(LastResponse.body())));

/** Questions about the `Problem` of the last response. */
export const TheApiError = {
    code: (): QuestionAdapter<string> =>
        Question.about('the error code', async (actor) => (await actor.answer(problem())).code),

    /** The field errors as `field:CODE` (`quantity:TOO_SMALL`), in the API's order. */
    fieldErrors: (): QuestionAdapter<string[]> =>
        Question.about('the fields with errors', async (actor) =>
            ((await actor.answer(problem())).errors ?? []).map((error) => `${error.field}:${error.code}`),
        ),

    /** The `Content-Type` header, which for an error is `application/problem+json`. */
    contentType: (): QuestionAdapter<string> =>
        Question.about('the content type of the error', async (actor) => {
            const value: unknown = (await actor.answer(LastResponse.headers()))['content-type'];
            return typeof value === 'string' ? value.split(';')[0]!.trim() : '';
        }),
};
