import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, ProfileSteps } from '../../src/screenplay/steps';

describe(Caracteristica('Ver el propio perfil'), () => {
    it(Escenario('con su token ve sus datos, los mismos que hay en la base', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una sesión abierta', AccountSteps.withoutBalance('MX')),
            Entonces('al consultar su perfil debe ver sus datos', ProfileSteps.showsCountryAndCurrency('MX', 'MXN')),
            Y('deben coincidir con su fila en la base', ProfileSteps.matchesDatabase()),
        );
    });

    it(Escenario('sin token no hay perfil', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Entonces('al pedir su perfil sin token la API debe pedirle autenticarse', ProfileSteps.withoutTokenIsRejected()),
        );
    });

    it(Escenario('con un token inválido tampoco', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Entonces(
                'al pedir su perfil con un token inventado la API debe rechazar el token',
                ProfileSteps.withInvalidTokenIsRejected('no.es-un.jwt'),
            ),
        );
    });
});
