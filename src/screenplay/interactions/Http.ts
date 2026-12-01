/**
 * The suite's HTTP protocol, and the only place that knows it.
 *
 * Everything step 0 found out about how to talk to the API lives here
 * (see `docs/api-notes.md`):
 *
 * - paths come from `Paths` (`src/api/paths.ts`), never from a string built in
 *   a task;
 * - the token travels as `Authorization: Bearer <access_token>`, only when the
 *   task asks for it (`auth: true`);
 * - `Idempotency-Key` (UUID) is only generated when the task asks for it
 *   (`idempotencyKey: true`);
 * - a successful response is validated against the schema the task passes, and
 *   every error against `Problem`: if the shape doesn't match, the calling step fails.
 *
 * Each task verifies the status and the content, with its `expectedStatus` and
 * its `expectedResponse` (see `verifyResponse`). Tasks never touch axios nor
 * build headers by hand.
 */
import { randomUUID } from 'node:crypto';

import { Ensure, equals, isGreaterThan } from '@serenity-js/assertions';
import { type Answerable, Check, Question, type QuestionAdapter, Task } from '@serenity-js/core';
import { GetRequest, LastResponse, PostRequest, Send } from '@serenity-js/rest';
import type { z } from 'zod';

import { ApiErrorSchema } from '../../api/schemas/ApiErrorSchema';
import { notes } from '../notes/SessionNotes';
import { violationsOf } from '../questions/api/Contract';

/** The names in braces of a path: `'/orders/{id}'` → `'id'`. */
type PathParamsOf<P extends string> = P extends `${string}{${infer Name}}${infer Rest}`
    ? Name | PathParamsOf<Rest>
    : never;

/** The schema of a successful response and the status that counts as success. Both or neither. */
type ExpectedShape = { schema: z.ZodType; successStatus: number } | { schema?: never; successStatus?: never };

export type RequestOptions<P extends string> = ExpectedShape & {
    /** Values of the path params (`{id}`, `{currency}`…). */
    pathParams?: Record<PathParamsOf<P>, Answerable<string>>;
    /** Query params. */
    query?: Answerable<object>;
    /**
     * `true`: sends the actor's session token. Without a session the request
     * goes out with no token, as someone who hasn't signed in would send it.
     */
    auth?: boolean;
    /** Sends this token as is (an invalid or revoked token). Wins over `auth`. */
    token?: Answerable<string>;
    /** `true`: a new UUID. A string: that one (to repeat a request). */
    idempotencyKey?: true | Answerable<string>;
};

const PATH_PARAM = /\{([^}]+)\}/g;

const pathOf = <P extends string>(path: P, values: RequestOptions<P>['pathParams']): QuestionAdapter<string> | string => {
    const names = [...path.matchAll(PATH_PARAM)].map((match) => match[1]!);
    if (names.length === 0) return path;
    return Question.about(path, async (actor) => {
        let resolved: string = path;
        for (const name of names) {
            const value = (values as Record<string, Answerable<string>> | undefined)?.[name];
            if (value === undefined) throw new Error(`Missing path param {${name}} for ${path}`);
            resolved = resolved.replace(`{${name}}`, encodeURIComponent(await actor.answer(value)));
        }
        return resolved;
    });
};

/** The request headers, resolved when it is sent. */
const headersOf = <P extends string>(
    options: RequestOptions<P>,
    extra: Record<string, string>,
): QuestionAdapter<Record<string, string>> =>
    Question.about('the request headers', async (actor) => {
        const headers: Record<string, string> = { Accept: 'application/json', ...extra };

        let token: string | null = null;
        if (options.token !== undefined) {
            token = await actor.answer(options.token);
        } else if (options.auth && (await actor.answer(notes().has('accessToken')))) {
            token = (await actor.answer(notes().get('accessToken'))).reveal();
        }
        if (token !== null) headers.Authorization = `Bearer ${token}`;

        if (options.idempotencyKey === true) {
            headers['Idempotency-Key'] = randomUUID();
        } else if (options.idempotencyKey !== undefined) {
            headers['Idempotency-Key'] = await actor.answer(options.idempotencyKey);
        }
        return headers;
    });

const configOf = <P extends string>(options: RequestOptions<P>, extra: Record<string, string> = {}) => ({
    headers: headersOf(options, extra),
    ...(options.query === undefined ? {} : { params: options.query }),
});

/**
 * After each call: if the API responded with the success status, the body must
 * satisfy the schema the task passed; if it responded with an error, the body
 * must be a `Problem`.
 */
const validateShape = <P extends string>(path: P, options: RequestOptions<P>) => [
    ...(options.schema === undefined
        ? []
        : [
              Check.whether(LastResponse.status(), equals(options.successStatus)).andIfSo(
                  Ensure.that(violationsOf(options.schema, `the response of ${path}`), equals([])),
              ),
          ]),
    Check.whether(LastResponse.status(), isGreaterThan(399)).andIfSo(
        Ensure.that(violationsOf(ApiErrorSchema, 'Problem'), equals([])),
    ),
];

export const Http = {
    /** `GET` to an API path. */
    get: <P extends string>(path: P, options: RequestOptions<P> = {}): Task =>
        Task.where(
            `#actor calls GET ${path}`,
            Send.a(GetRequest.to(pathOf(path, options.pathParams)).using(configOf(options))),
            ...validateShape(path, options),
        ),

    /**
     * `POST` to an API path. Without a body it sends `{}`: the API rejects an
     * empty `Content-Type: application/json` (422, see `docs/api-notes.md`).
     */
    post: <P extends string>(path: P, body?: Answerable<object>, options: RequestOptions<P> = {}): Task =>
        Task.where(
            `#actor calls POST ${path}`,
            Send.a(
                PostRequest.to(pathOf(path, options.pathParams))
                    .with(body ?? {})
                    .using(configOf(options)),
            ),
            ...validateShape(path, options),
        ),

    /** `POST` with a body that isn't valid JSON, to test how the API rejects it. */
    postRaw: <P extends string>(path: P, text: string, options: RequestOptions<P> = {}): Task =>
        Task.where(
            `#actor calls POST ${path} with a raw body`,
            Send.a(
                PostRequest.to(pathOf(path, options.pathParams))
                    .with(text)
                    .using({
                        ...configOf(options, { 'Content-Type': 'application/json' }),
                        // Without this axios would try to serialize the text again.
                        transformRequest: [(data: unknown) => data],
                    }),
            ),
            ...validateShape(path, options),
        ),

    /** `GET` to a path that is **not** in `Paths` (for the unknown-route 404). */
    getOutsideContract: (path: string): Task =>
        Task.where(
            `#actor calls GET ${path}`,
            Send.a(GetRequest.to(path).using({ headers: { Accept: 'application/json' } })),
            Ensure.that(violationsOf(ApiErrorSchema, 'Problem'), equals([])),
        ),
};
