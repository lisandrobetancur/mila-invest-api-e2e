import { describe, it } from '../../src/fixtures';
import { Caracteristica, Entonces, Escenario } from '../../src/gherkin/gherkin';
import { ErrorSteps } from '../../src/screenplay/steps';

/**
 * Every error is `application/problem+json` with the contract's `Problem`
 * shape. `ApiRejects` checks it in every negative scenario of the suite;
 * these are the platform cases.
 */
describe(Caracteristica('Errores de la plataforma'), () => {
    it(Escenario('una ruta desconocida responde 404 con un Problem', '@plataforma'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Entonces(
                'al pedir una ruta que no existe la API debe decir que no existe, con su título y su detalle',
                ErrorSteps.unknownRouteIsRejected(),
            ),
        );
    });

    it(Escenario('un endpoint protegido sin token responde 401', '@plataforma'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Entonces(
                'al pedir un portafolio sin haber iniciado sesión la API debe pedir autenticarse, con el mismo estado en el cuerpo',
                ErrorSteps.protectedEndpointWithoutTokenIsRejected(),
            ),
        );
    });

    it(Escenario('un cuerpo que no es JSON se rechaza como error de validación', '@plataforma'), async ({ actorCalled }) => {
        // The original request expected 400; the API answers 422 VALIDATION_ERROR
        // (contract §7.3: it replaces Fastify's 400). See docs/api-notes.md.
        await actorCalled('Licho').attemptsTo(
            Entonces(
                'al mandar un login con el JSON cortado la API debe decir que el cuerpo no se pudo interpretar, como único error',
                ErrorSteps.malformedBodyIsRejected(),
            ),
        );
    });
});
