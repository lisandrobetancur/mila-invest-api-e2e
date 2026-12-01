import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, LedgerSteps, ResetSteps } from '../../src/screenplay/steps';

/**
 * Serial: `POST /_testing/reset` truncates the whole database. Runs in
 * `api-serial`, after the whole parallel project.
 */
describe(Caracteristica('Restablecer los datos de prueba'), () => {
    it(Escenario('el reset borra todo y vuelve a sembrar la cuenta demo', '@plataforma', '@reset'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene un usuario de prueba', AccountSteps.withBalance('1000', 'COP')),
            Entonces('al restablecer los datos de la API su usuario ya no debe existir', ResetSteps.removesTheirUser()),
            Y('la cuenta demo debe volver a estar, con sus posiciones sembradas', ResetSteps.demoAccountIsSeeded()),
            Y('el ledger debe cuadrar', LedgerSteps.isBalanced()),
        );
    });
});
