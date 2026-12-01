import type { Activity, Answerable } from '@serenity-js/core';
import { DeleteRequest, GetRequest, PatchRequest, PostRequest, PutRequest, Send } from '@serenity-js/rest';
import type { z } from 'zod';

import type { CallSpec, HttpMethod, PathParamsOf } from './CallSpec';
import { configOf, pathOf } from './request';
import { validateShape } from './shape';
import type { StatusCode } from '../../support';

/**
 * Every REST call of the suite. A task states only what is specific to its
 * endpoint, and `ApiCall` owns the protocol:
 *
 * ```ts
 * ApiCall.post(Paths.orders)
 *     .withBody(body)
 *     .authenticated()
 *     .withIdempotencyKey()
 *     .expecting(OrderSchema, HttpStatus.Created)
 *     .send()
 * ```
 *
 * It is **immutable**: each method answers a new `ApiCall` and leaves the one
 * it was called on as it was, so a call kept in a constant can be reused.
 *
 * `send()` answers the activities that send it and validate the shape of the response (the `expecting` schema on
 * success, `Problem` on every error). It does **not** verify the status nor the
 * content: each task does that with its `expectedStatus` and `expectedResponse`.
 */
export class ApiCall<P extends string> {
    static get<P extends string>(path: P): ApiCall<P> {
        return ApiCall.#to('GET', path);
    }

    /** Without a body it sends `{}`: the API rejects an empty `Content-Type: application/json` (see `docs/api-notes.md`). */
    static post<P extends string>(path: P): ApiCall<P> {
        return ApiCall.#to('POST', path);
    }

    static put<P extends string>(path: P): ApiCall<P> {
        return ApiCall.#to('PUT', path);
    }

    static patch<P extends string>(path: P): ApiCall<P> {
        return ApiCall.#to('PATCH', path);
    }

    static delete<P extends string>(path: P): ApiCall<P> {
        return ApiCall.#to('DELETE', path);
    }

    static #to<P extends string>(method: HttpMethod, path: P): ApiCall<P> {
        return new ApiCall({ method, path, pathParams: {}, authenticated: false, headers: {} });
    }

    readonly #spec: CallSpec<P>;

    private constructor(spec: CallSpec<P>) {
        this.#spec = spec;
    }

    /** A JSON body: an object or a question about one, answered when the call is sent. */
    withBody(body: Answerable<object>): ApiCall<P> {
        return new ApiCall({ ...this.#spec, body });
    }

    /** A body sent as is, to test how the API rejects one that isn't valid JSON. */
    withRawBody(text: string): ApiCall<P> {
        return new ApiCall({ ...this.#spec, rawBody: text });
    }

    /** Fills the path's `{name}` segments, URL-encoded. Several calls add up. */
    withPathParams(params: Record<PathParamsOf<P>, Answerable<string>>): ApiCall<P> {
        return new ApiCall({ ...this.#spec, pathParams: { ...this.#spec.pathParams, ...params } });
    }

    withQueryParams(query: Answerable<object>): ApiCall<P> {
        return new ApiCall({ ...this.#spec, query });
    }

    /** Sends the actor's session token. Without a session the request goes out with no token. */
    authenticated(): ApiCall<P> {
        return new ApiCall({ ...this.#spec, authenticated: true });
    }

    /** Sends this token as is (an invalid or revoked token). */
    authenticatedWith(token: Answerable<string>): ApiCall<P> {
        return new ApiCall({ ...this.#spec, token });
    }

    /** Without a key: a new UUID. With one: that one, to repeat a request. */
    withIdempotencyKey(key?: Answerable<string>): ApiCall<P> {
        return new ApiCall({ ...this.#spec, idempotencyKey: key ?? true });
    }

    /** A header beyond the protocol's; it wins over the protocol's of the same name. */
    withHeader(name: string, value: Answerable<string>): ApiCall<P> {
        return new ApiCall({ ...this.#spec, headers: { ...this.#spec.headers, [name]: value } });
    }

    /** The schema the body must satisfy when the API responds with `status`. */
    expecting(schema: z.ZodType, status: StatusCode): ApiCall<P> {
        return new ApiCall({ ...this.#spec, expected: { schema, status } });
    }

    /**
     * The activities that send the call and validate the shape of its
     * response. A list, not a task, so the report shows them right under the
     * task that sends the call: `...ApiCall.post(Paths.orders)…send()`.
     */
    send(): Activity[] {
        const spec = this.#spec;
        return [Send.a(requestOf(spec)), validateShape(spec.path, spec.expected)];
    }
}

const requestOf = <P extends string>(spec: CallSpec<P>) => {
    const url = pathOf(spec);
    switch (spec.method) {
        case 'GET':
            return GetRequest.to(url).using(configOf(spec, false));
        case 'DELETE':
            return DeleteRequest.to(url).using(configOf(spec, spec.body !== undefined));
        case 'POST':
            return PostRequest.to(url)
                .with(spec.rawBody ?? spec.body ?? {})
                .using(configOf(spec, true));
        case 'PUT':
            return PutRequest.to(url)
                .with(spec.rawBody ?? spec.body ?? {})
                .using(configOf(spec, true));
        case 'PATCH':
            return PatchRequest.to(url)
                .with(spec.rawBody ?? spec.body ?? {})
                .using(configOf(spec, true));
    }
};
