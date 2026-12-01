import { Question, type QuestionAdapter } from '@serenity-js/core';
import { LastResponse } from '@serenity-js/rest';
import type { z } from 'zod';

/**
 * The violations of a contract schema in the last response, one readable line
 * per field: `total: expected string, received 41098.36`. Empty if the body
 * complies.
 */
export const violationsOf = (schema: z.ZodType, name: string): QuestionAdapter<string[]> =>
    Question.about(`the contract violations in ${name}`, async (actor) => {
        const body: unknown = await actor.answer(LastResponse.body());
        const result = schema.safeParse(body);
        return result.success ? [] : result.error.issues.map((issue) => describe(issue, body));
    });

function describe(issue: z.core.$ZodIssue, root: unknown): string {
    const path = issue.path.map(String).join('.') || '(root)';
    const received = issue.path.reduce<unknown>(
        (value, key) =>
            value !== null && typeof value === 'object' ? (value as Record<PropertyKey, unknown>)[key] : undefined,
        root,
    );
    if (issue.code === 'invalid_type') {
        return received === undefined
            ? `${path}: missing (expected ${issue.expected})`
            : `${path}: expected ${issue.expected}, received ${JSON.stringify(received)}`;
    }
    return `${path}: ${issue.message} (received ${JSON.stringify(received)})`;
}
