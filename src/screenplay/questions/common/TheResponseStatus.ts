import { LastResponse } from '@serenity-js/rest';

/**
 * El estado de la última respuesta, para cualquier código. Solo devuelve el
 * valor: quien afirma es `Ensure.that(TheResponseStatus.was(), equals(HttpStatus.Created))`.
 */
export class TheResponseStatus {
    static was = () => LastResponse.status().describedAs('the response status code');
}
