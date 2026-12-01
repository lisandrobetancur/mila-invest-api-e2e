import { LastResponse } from '@serenity-js/rest';
import type { z } from 'zod';

/**
 * The body of the last response. None of these questions asserts: they only
 * return a value, and the assertion is `Ensure.that(question, expectation)`.
 */
export class TheResponseBody {
    /** The body of the last response. Only returns the value. */
    static was = <T>() => LastResponse.body<T>().describedAs('the response body');

    /** Body typed and validated against the schema (to read data or store it in notes). */
    static parsedAs = <S extends z.ZodType>(schema: S) =>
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
