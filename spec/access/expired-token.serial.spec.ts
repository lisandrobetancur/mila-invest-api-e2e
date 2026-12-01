import { afterEach, describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, ControlSteps, ProfileSteps } from '../../src/screenplay/steps';

// Serial: moves the API clock, which is global.
describe(Caracteristica('Vencimiento del access token'), () => {
    afterEach(async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(...ControlSteps.restored());
    });

    it(Escenario('pasados 15 minutos el access token vence', '@acceso', '@reloj'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una sesión abierta', AccountSteps.withoutBalance()),
            Y('pasan 16 minutos en el reloj de la API', ControlSteps.clockMovedMinutesAhead(16)),
            Entonces('al consultar su perfil la API debe decirle que su token venció', ProfileSteps.expiredTokenIsRejected()),
        );
    });
});
