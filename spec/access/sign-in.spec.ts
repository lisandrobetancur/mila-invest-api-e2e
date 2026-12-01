import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, ProfileSteps, SessionSteps } from '../../src/screenplay/steps';

describe(Caracteristica('Iniciar sesión'), () => {
    it(Escenario('con credenciales correctas recibe un par de tokens que sirve', '@smoke', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta', AccountSteps.withoutBalance()),
            Entonces(
                'al iniciar sesión con su correo y su contraseña debe recibir un access token de 15 minutos y un refresh token',
                SessionSteps.signsInWithTheirCredentials(),
            ),
            Y('la sesión nueva debe quedar en la base', SessionSteps.activeAre(2)),
            Y('con ese token debe poder ver su perfil', ProfileSteps.showsTheirEmail()),
        );
    });

    it(Escenario('con una contraseña incorrecta no entra', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta', AccountSteps.withoutBalance()),
            Entonces(
                'al iniciar sesión con una contraseña que no es la suya la API debe rechazar las credenciales',
                SessionSteps.signInWithWrongPasswordIsRejected(),
            ),
            Y('no debe abrirse ninguna sesión nueva', SessionSteps.activeAre(1)),
        );
    });

    it(Escenario('con un correo que no existe recibe el mismo error', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Entonces(
                'al iniciar sesión con un correo sin cuenta la API no debe decir si el correo existe',
                SessionSteps.signInWithUnknownEmailIsRejected(),
            ),
        );
    });
});
