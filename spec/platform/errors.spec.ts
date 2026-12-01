import { Ensure, equals } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { ApiErrorSchema } from '../../src/api/schemas';
import { TheApiError, TheResponseBody, TheResponseStatus } from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import { ApiRejects, RequestUnknownRoute, SendMalformedBody, ViewPortfolio } from '../../src/screenplay/tasks';

/**
 * Every error is `application/problem+json` with the contract's `Problem`
 * shape. `ApiRejects` checks it in every negative scenario of the suite;
 * these are the platform cases.
 */
describe(Caracteristica('Errores de la plataforma'), () => {
    it(Escenario('una ruta desconocida responde 404 con un Problem', '@plataforma'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Cuando('#actor pide una ruta que no existe', RequestUnknownRoute()),
            Entonces('la API dice que no existe', ApiRejects.with('NOT_FOUND')),
            Y(
                'el error trae su título y su detalle',
                Ensure.that(TheResponseBody.was(ApiErrorSchema), hasFields({ type: 'about:blank', status: 404 })),
            ),
        );
    });

    it(Escenario('un endpoint protegido sin token responde 401', '@plataforma'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Cuando('#actor pide un portafolio sin haber iniciado sesión', ViewPortfolio(HttpStatus.Unauthorized)),
            Entonces('la API pide autenticarse', ApiRejects.with('AUTH_TOKEN_INVALID')),
            Y('el estado del cuerpo coincide con el de la respuesta', Ensure.that(TheResponseBody.was(ApiErrorSchema).status, equals(TheResponseStatus.was()))),
        );
    });

    it(Escenario('un cuerpo que no es JSON se rechaza como error de validación', '@plataforma'), async ({ actorCalled }) => {
        // The original request expected 400; the API answers 422 VALIDATION_ERROR
        // (contract §7.3: it replaces Fastify's 400). See docs/api-notes.md.
        await actorCalled('Licho').attemptsTo(
            Cuando('#actor manda un login con el JSON cortado', SendMalformedBody()),
            Entonces(
                'la API dice que el cuerpo no se pudo interpretar',
                ApiRejects.with('VALIDATION_ERROR').inField('body', 'INVALID_FORMAT'),
            ),
            Y('es el único error', Ensure.that(TheApiError.fieldErrors(), equals(['body:INVALID_FORMAT']))),
        );
    });
});
