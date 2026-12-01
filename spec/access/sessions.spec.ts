import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, Pero, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, SessionSteps } from '../../src/screenplay/steps';

describe(Caracteristica('Renovar y cerrar la sesión'), () => {
    it(Escenario('el refresh rota el par y el token usado ya no sirve', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una sesión abierta', AccountSteps.withoutBalance()),
            Entonces('al renovar su sesión debe recibir un par nuevo', SessionSteps.refreshes()),
            Y('en la base debe seguir con una sola sesión activa', SessionSteps.activeAre(1)),
            Pero('si alguien reusa el refresh anterior, la API debe rechazarlo', SessionSteps.previousRefreshIsRejected()),
            Y(
                'debe cerrar toda la cadena: tampoco debe servir el token nuevo',
                SessionSteps.currentRefreshIsRejected(),
                SessionSteps.activeAre(0),
            ),
        );
    });

    it(Escenario('cerrar sesión invalida el refresh token', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una sesión abierta', AccountSteps.withoutBalance()),
            Entonces('al cerrar su sesión la API debe confirmar sin contenido', SessionSteps.signsOut()),
            Y('su sesión debe quedar revocada en la base', SessionSteps.activeAre(0)),
            Y('su refresh token ya no debe renovar nada', SessionSteps.currentRefreshIsRejected()),
        );
    });
});
