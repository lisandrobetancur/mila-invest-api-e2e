/**
 * The suite's HTTP protocol, and the only place that knows it.
 *
 * Everything step 0 found out about how to talk to the API lives here
 * (see `docs/api-notes.md`):
 *
 * - paths come from the generated contract (`Endpoints`), never from a string
 *   built in a task;
 * - the token travels as `Authorization: Bearer <access_token>` and is only set
 *   when the contract says the operation requires it;
 * - `Idempotency-Key` (UUID) is only generated when the contract requires it;
 * - every successful response is validated against its contract schema, and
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

import {
    type Endpoint,
    type EndpointName,
    type QueryParams,
    type RequestBodies,
    Schemas,
} from '../contract/contract.generated';
import { notes } from '../notes/SessionNotes';
import { violationsOf } from '../questions/api/Contract';

type PathParamsOf<E extends Endpoint> = E['pathParams'][number];

type RequestBodyOf<E extends Endpoint> = E['name'] extends keyof RequestBodies ? RequestBodies[E['name']] : never;
type QueryOf<E extends Endpoint> = E['name'] extends keyof QueryParams ? QueryParams[E['name']] : never;

export interface RequestOptions<E extends Endpoint> {
    /** Values of the path params (`{id}`, `{currency}`…). */
    pathParams?: Record<PathParamsOf<E>, Answerable<string>>;
    /** Query params, typed by the contract. */
    query?: Answerable<QueryOf<E>>;
    /**
     * The token to send. Undefined: the actor's session token if the operation
     * requires one. `null`: none. A string: that one, as is (an invalid token).
     */
    token?: Answerable<string> | null;
    /** Undefined: a new UUID if the contract requires it. `null`: not sent. */
    idempotencyKey?: Answerable<string> | null;
}

const pathOf = <E extends Endpoint>(
    endpoint: E,
    values: RequestOptions<E>['pathParams'],
): QuestionAdapter<string> | string => {
    if (endpoint.pathParams.length === 0) return endpoint.path;
    return Question.about(endpoint.path, async (actor) => {
        let path: string = endpoint.path;
        for (const name of endpoint.pathParams as readonly PathParamsOf<E>[]) {
            const value = values?.[name];
            if (value === undefined) {
                throw new Error(`Missing path param {${String(name)}} for ${endpoint.method} ${endpoint.path}`);
            }
            path = path.replace(`{${String(name)}}`, encodeURIComponent(await actor.answer(value)));
        }
        return path;
    });
};

/**
 * The request headers, resolved when it is sent:
 *
 * - `Authorization: Bearer …` with the actor's session token, if the operation
 *   requires it and the actor has a session (without a session, the request
 *   goes out with no token, as someone who hasn't signed in would send it);
 * - a new `Idempotency-Key` if the contract requires it.
 */
const headersOf = <E extends Endpoint>(
    endpoint: E,
    options: RequestOptions<E>,
    extra: Record<string, string>,
): QuestionAdapter<Record<string, string>> =>
    Question.about('the request headers', async (actor) => {
        const headers: Record<string, string> = { Accept: 'application/json', ...extra };

        let token: string | null = null;
        if (options.token === undefined) {
            if (endpoint.requiresToken && (await actor.answer(notes().has('accessToken')))) {
                token = (await actor.answer(notes().get('accessToken'))).reveal();
            }
        } else if (options.token !== null) {
            token = await actor.answer(options.token);
        }
        if (token !== null) headers.Authorization = `Bearer ${token}`;

        if (options.idempotencyKey === undefined) {
            if (endpoint.requiresIdempotencyKey) headers['Idempotency-Key'] = randomUUID();
        } else if (options.idempotencyKey !== null) {
            headers['Idempotency-Key'] = await actor.answer(options.idempotencyKey);
        }
        return headers;
    });

const configOf = <E extends Endpoint>(endpoint: E, options: RequestOptions<E>, extra: Record<string, string> = {}) => ({
    headers: headersOf(endpoint, options, extra),
    ...(options.query === undefined ? {} : { params: options.query }),
});

/**
 * After each call: if the API responded with the contract's success status,
 * the body must satisfy its schema; if it responded with an error, the body
 * must be a `Problem`.
 */
const validateShape = (endpoint: Endpoint) => {
    const schema = (Schemas as Partial<Record<EndpointName, (typeof Schemas)[keyof typeof Schemas]>>)[endpoint.name];
    return [
        ...(schema === undefined
            ? []
            : [
                  Check.whether(LastResponse.status(), equals(endpoint.successStatus)).andIfSo(
                      Ensure.that(violationsOf(schema, `the response of ${endpoint.name}`), equals([])),
                  ),
              ]),
        Check.whether(LastResponse.status(), isGreaterThan(399)).andIfSo(
            Ensure.that(violationsOf(Schemas.Problem, 'Problem'), equals([])),
        ),
    ];
};

export const Http = {
    /** `GET` to a contract operation. */
    get: <E extends Endpoint>(endpoint: E, options: RequestOptions<E> = {}): Task =>
        Task.where(
            `#actor calls ${endpoint.method} ${endpoint.path}`,
            Send.a(GetRequest.to(pathOf(endpoint, options.pathParams)).using(configOf(endpoint, options))),
            ...validateShape(endpoint),
        ),

    /**
     * `POST` to a contract operation, with its typed body. Without a body it
     * sends `{}`: the API rejects an empty `Content-Type: application/json`
     * (422, see `docs/api-notes.md`).
     */
    post: <E extends Endpoint>(endpoint: E, body?: Answerable<RequestBodyOf<E>>, options: RequestOptions<E> = {}): Task =>
        Task.where(
            `#actor calls ${endpoint.method} ${endpoint.path}`,
            Send.a(
                PostRequest.to(pathOf(endpoint, options.pathParams))
                    .with(body ?? {})
                    .using(configOf(endpoint, options)),
            ),
            ...validateShape(endpoint),
        ),

    /** `POST` with a body that isn't valid JSON, to test how the API rejects it. */
    postRaw: <E extends Endpoint>(endpoint: E, text: string, options: RequestOptions<E> = {}): Task =>
        Task.where(
            `#actor calls ${endpoint.method} ${endpoint.path} with a raw body`,
            Send.a(
                PostRequest.to(pathOf(endpoint, options.pathParams))
                    .with(text)
                    .using({
                        ...configOf(endpoint, options, { 'Content-Type': 'application/json' }),
                        // Without this axios would try to serialize the text again.
                        transformRequest: [(data: unknown) => data],
                    }),
            ),
            ...validateShape(endpoint),
        ),

    /** `GET` to a path that is **not** in the contract (for the unknown-route 404). */
    getOutsideContract: (path: string): Task =>
        Task.where(
            `#actor calls GET ${path}`,
            Send.a(GetRequest.to(path).using({ headers: { Accept: 'application/json' } })),
            Ensure.that(violationsOf(Schemas.Problem, 'Problem'), equals([])),
        ),
};
