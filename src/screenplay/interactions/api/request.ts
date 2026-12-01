import { randomUUID } from 'node:crypto';

import { type Answerable, Question, type QuestionAdapter } from '@serenity-js/core';

import { notes } from '../../notes/SessionNotes';
import type { CallSpec } from './CallSpec';

const PATH_PARAM = /\{([^}]+)\}/g;

/**
 * The path with each `{name}` filled with its parameter, URL-encoded. A
 * placeholder with no parameter and a parameter with no placeholder are both
 * refused.
 */
export const pathOf = <P extends string>(spec: CallSpec<P>): QuestionAdapter<string> | string => {
    const names = [...spec.path.matchAll(PATH_PARAM)].map((match) => match[1]!);
    const values: Readonly<Record<string, Answerable<string> | undefined>> = spec.pathParams;

    const redundant = Object.keys(values).filter((name) => !names.includes(name));
    if (redundant.length > 0) throw new Error(`Redundant path params for ${spec.path}: ${redundant.join(', ')}`);
    if (names.length === 0) return spec.path;

    return Question.about(spec.path, async (actor) => {
        let path: string = spec.path;
        for (const name of names) {
            const value = values[name];
            if (value === undefined) throw new Error(`Missing path param {${name}} for ${spec.path}`);
            path = path.replace(`{${name}}`, encodeURIComponent(await actor.answer(value)));
        }
        return path;
    });
};

/** The `Content-Type` of what the call sends, or none when it sends no body. */
const contentTypeOf = <P extends string>(spec: CallSpec<P>, sendsBody: boolean): string | undefined =>
    sendsBody || spec.rawBody !== undefined ? 'application/json' : undefined;

/**
 * The request headers, resolved when it is sent:
 *
 * - `Content-Type` only when there is a body;
 * - `Authorization: Bearer …` with the given token, or with the actor's
 *   session token if the call is `authenticated()` and the actor has a session
 *   (without one, it goes out with no token, as someone who hasn't signed in
 *   would send it);
 * - `Idempotency-Key` if the call asks for it;
 * - the call's own headers last, so they win.
 */
const headersOf = <P extends string>(spec: CallSpec<P>, sendsBody: boolean): QuestionAdapter<Record<string, string>> =>
    Question.about('the request headers', async (actor) => {
        const headers: Record<string, string> = { Accept: 'application/json' };

        const contentType = contentTypeOf(spec, sendsBody);
        if (contentType !== undefined) headers['Content-Type'] = contentType;

        let token: string | null = null;
        if (spec.token !== undefined) {
            token = await actor.answer(spec.token);
        } else if (spec.authenticated && (await actor.answer(notes().has('accessToken')))) {
            token = (await actor.answer(notes().get('accessToken'))).reveal();
        }
        if (token !== null) headers.Authorization = `Bearer ${token}`;

        if (spec.idempotencyKey === true) {
            headers['Idempotency-Key'] = randomUUID();
        } else if (spec.idempotencyKey !== undefined) {
            headers['Idempotency-Key'] = await actor.answer(spec.idempotencyKey);
        }

        for (const [name, value] of Object.entries(spec.headers)) {
            headers[name] = await actor.answer(value);
        }
        return headers;
    });

/** The axios config of the call. */
export const configOf = <P extends string>(spec: CallSpec<P>, sendsBody: boolean) => ({
    headers: headersOf(spec, sendsBody),
    ...(spec.query === undefined ? {} : { params: spec.query }),
    // A raw body goes out as it is: without this axios would try to serialize the text again.
    ...(spec.rawBody === undefined ? {} : { transformRequest: [(data: unknown) => data] }),
});
