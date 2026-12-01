import { Question, type QuestionAdapter } from '@serenity-js/core';
import { LastResponse } from '@serenity-js/rest';

/**
 * Questions about the **listings** in the last response: how many items it
 * has and what values a field has in each one. They are transformations; to
 * read a field use the typed body (`TheResponseBody.was(XSchema)`), and for the
 * status, `TheResponseStatus.was()`.
 */
export const TheResponse = {
    /** How many items a listing has (paginated `items` or a plain array). */
    itemCount: (): QuestionAdapter<number> =>
        Question.about('the number of items in the response', async (actor) => itemsOf(await actor.answer(LastResponse.body())).length),

    /** How many items the array at a body path has: `countAt('points')`. */
    countAt: (path: string): QuestionAdapter<number> =>
        Question.about(`the number of items in ${path}`, async (actor) => {
            const value = readField<unknown>(await actor.answer(LastResponse.body()), path);
            if (!Array.isArray(value)) throw new Error(`${path} is not an array: ${JSON.stringify(value)}`);
            return value.length;
        }),

    /** The values of a field in each item of a listing: `valuesOf('country')`. */
    valuesOf: <T = unknown>(field: string): QuestionAdapter<T[]> =>
        Question.about(`the values of ${field} in the listing`, async (actor) =>
            itemsOf(await actor.answer(LastResponse.body())).map((item) => readField<T>(item, field)),
        ),
};

export function readField<T>(root: unknown, path: string): T {
    let value: unknown = root;
    for (const key of path.split('.')) {
        if (value === null || typeof value !== 'object' || !(key in value)) {
            throw new Error(`The response has no field ${path} (missing ${key}): ${JSON.stringify(root)}`);
        }
        value = (value as Record<string, unknown>)[key];
    }
    return value as T;
}

export function itemsOf(body: unknown): unknown[] {
    if (Array.isArray(body)) return body;
    if (body !== null && typeof body === 'object' && Array.isArray((body as { items?: unknown }).items)) {
        return (body as { items: unknown[] }).items;
    }
    throw new Error(`The response is not a listing: ${JSON.stringify(body)}`);
}
