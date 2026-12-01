import { afterEach, describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { HttpStatus } from '../../src/screenplay/support';
import { ApiRejects, CreateTestUser, RestoreControl, StopClock, ViewProfile } from '../../src/screenplay/tasks';

// Serial: moves the API clock, which is global.
describe(Caracteristica('Vencimiento del access token'), () => {
    afterEach(async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(RestoreControl());
    });

    it(Escenario('pasados 15 minutos el access token vence', '@acceso', '@reloj'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una sesión abierta', CreateTestUser.withoutBalance()),
            Y('pasan 16 minutos en el reloj de la API', StopClock.minutesFromNow(16)),
            Cuando('consulta su perfil', ViewProfile(HttpStatus.Unauthorized)),
            Entonces('la API le dice que su token venció', ApiRejects.with('AUTH_TOKEN_EXPIRED')),
        );
    });
});
