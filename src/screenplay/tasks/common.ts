import { contain, Ensure, equals } from '@serenity-js/assertions';
import { type Activity, type Answerable, type AnswersQuestions, type PerformsActivities, Question, Task, the } from '@serenity-js/core';
import { LastResponse } from '@serenity-js/rest';

import {
    DepositSchema,
    InstrumentListSchema,
    LoginResponseSchema,
    OrderSchema,
    RegisterResponseSchema,
    type TestUserSchema,
    UserProfileSchema,
} from '../../api/schemas';
import type { ErrorCode, FieldErrorCode } from '../contract/contract.generated';
import { Secret } from '../notes/Secret';
import { notes } from '../notes/SessionNotes';
import { StatusOfErrorCode, TheApiError, ThePortfolio, TheResponseBody, TheResponseStatus } from '../questions';
import type { ExpectedResponse } from '../support';

/** A value from the response wrapped in `Secret`, so it does not show up in the report. */
export const secretOf = (value: Answerable<string>) =>
    Question.about('a secret value', async (actor: AnswersQuestions) => new Secret(await actor.answer(value)));

/**
 * What every API task does after sending its request, in two separate steps:
 * first the status, then (if requested) the content.
 *
 * ```ts
 * Task.where(the`#actor registers an account`,
 *     ApiCall.post(Paths.authRegister).withBody(data).expecting(RegisterResponseSchema, HttpStatus.Created).send(),
 *     ...verifyResponse(expectedStatus, expectedResponse),
 * )
 * ```
 */
export const verifyResponse = (expectedStatus: number, expectedResponse?: ExpectedResponse): Activity[] => [
    Ensure.that(TheResponseStatus.was(), equals(expectedStatus)),
    // TODO: missing Zod schema. Shared by every task, for success and error bodies alike, so no single schema
    // applies; ApiCall already validates the body against the endpoint's contract schema or `Problem`.
    ...(expectedResponse ? [Ensure.that(LastResponse.body().describedAs('the response body'), expectedResponse)] : []),
];

/** A task's default `expectedResponse`: it only applies when the happy-path status is expected. */
export const ifHappyPath = (
    expectedStatus: number,
    happyStatus: number,
    expected: ExpectedResponse,
): ExpectedResponse | undefined => (expectedStatus === happyStatus ? expected : undefined);

// ---------- remember data from the last response ----------
//
// API tasks do not take notes: they send, and verify status and content.
// Whatever a later step needs (ids, tokens, the order) is saved by one of
// these tasks, which reads the body **validated** against its schema.

type SessionSchema = typeof RegisterResponseSchema | typeof TestUserSchema;

/**
 * Saves the user and the token pair from a sign-up (`POST /auth/register`)
 * or from a test user (`POST /_testing/users`), which respond the same way. The
 * password is not in the response: it is the one that was sent.
 */
export const RememberSession = (password: string, schema: SessionSchema = RegisterResponseSchema): Task => {
    const session = () => TheResponseBody.was(schema);
    return Task.where(
        the`#actor remembers their new session`,
        notes().set('userId', session().user.id),
        notes().set('email', session().user.email),
        notes().set('password', new Secret(password)),
        notes().set('accessToken', secretOf(session().tokens.access_token)),
        notes().set('refreshToken', secretOf(session().tokens.refresh_token)),
    );
};

/** Saves the token pair from a login or a refresh (`/auth/login`, `/auth/refresh`). */
export const RememberTokens = (): Task =>
    Task.where(
        the`#actor remembers their new tokens`,
        notes().set('accessToken', secretOf(TheResponseBody.was(LoginResponseSchema).access_token)),
        notes().set('refreshToken', secretOf(TheResponseBody.was(LoginResponseSchema).refresh_token)),
    );

/** Saves the id and email of the profile just fetched (`GET /me`). */
export const RememberProfile = (): Task =>
    Task.where(
        the`#actor remembers their profile`,
        notes().set('userId', TheResponseBody.was(UserProfileSchema).id),
        notes().set('email', TheResponseBody.was(UserProfileSchema).email),
    );

/** Saves in `lastOrder` the order the API just accepted (`POST /orders`). */
export const RememberOrder = (): Task =>
    Task.where(the`#actor remembers the order`, notes().set('lastOrder', TheResponseBody.was(OrderSchema)));

/** Saves in `lastDeposit` the deposit the API just accepted. */
export const RememberDeposit = (): Task =>
    Task.where(the`#actor remembers the deposit`, notes().set('lastDeposit', TheResponseBody.was(DepositSchema)));

/** Saves in `portfolioSummary` the totals of the portfolio just fetched (`GET /portfolio`). */
export const RememberPortfolio = (): Task =>
    Task.where(the`#actor remembers the portfolio totals`, notes().set('portfolioSummary', ThePortfolio.summary()));

/** Saves the `next_cursor` of the instrument page just listed, for `ViewNextPage`. */
export const RememberNextPage = (): Task =>
    Task.where(
        the`#actor remembers where the next page starts`,
        notes().set(
            'nextCursor',
            TheResponseBody.was(InstrumentListSchema).as((page) => page.next_cursor),
        ),
    );

/**
 * The API rejected the last request with an error code from the contract: the
 * status is the one that matches that code, the body is a `Problem` and the
 * content type is `application/problem+json`.
 *
 * ```ts
 * Entonces('la API rechaza la compra', ApiRejects.with('INSUFFICIENT_FUNDS'))
 * Entonces('la cantidad es inválida', ApiRejects.with('VALIDATION_ERROR').inField('quantity', 'TOO_SMALL'))
 * ```
 */
export class ApiRejects extends Task {
    static with(code: ErrorCode): ApiRejects {
        return new ApiRejects(code, []);
    }

    private constructor(
        private readonly code: ErrorCode,
        private readonly fields: readonly string[],
    ) {
        super(`#actor sees that the API rejects the request with ${code}`);
    }

    /** Also, the `Problem` carries that error on that field. */
    inField(field: string, code: FieldErrorCode): ApiRejects {
        return new ApiRejects(this.code, [...this.fields, `${field}:${code}`]);
    }

    override async performAs(actor: PerformsActivities): Promise<void> {
        await actor.attemptsTo(
            Ensure.that(TheApiError.code(), equals(this.code)),
            Ensure.that(TheResponseStatus.was(), equals(StatusOfErrorCode[this.code])),
            Ensure.that(TheApiError.contentType(), equals('application/problem+json')),
            ...this.fields.map((field) => Ensure.that(TheApiError.fieldErrors(), contain(field))),
        );
    }
}
