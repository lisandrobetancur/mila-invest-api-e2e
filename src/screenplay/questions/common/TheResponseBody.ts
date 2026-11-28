import { LastResponse } from '@serenity-js/rest';
import type { z } from 'zod';

/**
 * El cuerpo de la última respuesta. Ninguna de estas preguntas afirma: solo
 * devuelven un valor, y quien afirma es `Ensure.that(pregunta, expectativa)`.
 */
export class TheResponseBody {
    /** El body de la última respuesta. Solo devuelve el valor. */
    static was = <T>() => LastResponse.body<T>().describedAs('the response body');

    /** Body tipado y validado contra el schema (para leer datos o guardarlos en notes). */
    static parsedAs = <S extends z.ZodType>(schema: S) =>
        LastResponse.body()
            .as((json): z.infer<S> => schema.parse(json))
            .describedAs('the response body');

    /** Contrato: lista de violaciones ([] si cumple). */
    static contractViolations = (schemaName: string, schema: z.ZodType) =>
        LastResponse.body()
            .as((json) => {
                const result = schema.safeParse(json);
                return result.success ? [] : result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
            })
            .describedAs(`the contract violations against ${schemaName}`);
}
