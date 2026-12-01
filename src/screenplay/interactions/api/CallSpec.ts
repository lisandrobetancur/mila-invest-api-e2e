import type { Answerable } from '@serenity-js/core';
import type { z } from 'zod';
import type { StatusCode } from '../../support';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** The names in braces of a path: `'/orders/{id}'` → `'id'`. */
export type PathParamsOf<P extends string> = P extends `${string}{${infer Name}}${infer Rest}`
    ? Name | PathParamsOf<Rest>
    : never;

/** The schema a successful response must satisfy, and the status that counts as success. */
export interface ExpectedShape {
    readonly schema: z.ZodType;
    readonly status: StatusCode;
}

/** What a call is, once the fluent methods of `ApiCall` have described it. Never changed: each method makes a new one. */
export interface CallSpec<P extends string> {
    readonly method: HttpMethod;
    readonly path: P;
    /** A JSON body. */
    readonly body?: Answerable<object>;
    /** A body sent as is, not serialized: for a body that isn't valid JSON. */
    readonly rawBody?: string;
    /** Typed by `ApiCall.withPathParams`, which only accepts the names in braces of `path`. */
    readonly pathParams: Readonly<Record<string, Answerable<string>>>;
    readonly query?: Answerable<object>;
    /** Sends the actor's session token, if they have one. */
    readonly authenticated: boolean;
    /** Sends this token as is. Wins over `authenticated`. */
    readonly token?: Answerable<string>;
    /** `true`: a new UUID. A string: that one. */
    readonly idempotencyKey?: true | Answerable<string>;
    /** Headers beyond the protocol's; they win over the protocol's of the same name. */
    readonly headers: Readonly<Record<string, Answerable<string>>>;
    readonly expected?: ExpectedShape;
}
