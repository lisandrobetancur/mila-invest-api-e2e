import { LastResponse } from '@serenity-js/rest';
import type { z } from 'zod';

/**
 * The body of the last response. None of these questions asserts: they only
 * return a value, and the assertion is `Ensure.that(question, expectation)`.
 */
export class TheResponseBody {
    /**
     * The body of the last response, validated and typed with a Zod schema
     * (to assert on it, read a field or store it in notes). Throws if the body
     * does not match the schema.
     */
    static was = <S extends z.ZodType>(schema: S) =>
        LastResponse.body()
            .as((json): z.infer<S> => schema.parse(json))
            .describedAs('the response body');

    /** Contract: list of violations ([] if it complies). */
    static contractViolations = (schemaName: string, schema: z.ZodType) =>
        LastResponse.body()
            .as((json) => {
                const result = schema.safeParse(json);
                return result.success ? [] : result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
            })
            .describedAs(`the contract violations against ${schemaName}`);
}
