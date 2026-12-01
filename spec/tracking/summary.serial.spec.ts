import { afterEach, describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, ControlSteps, SummarySteps } from '../../src/screenplay/steps';

/**
 * Serial: prices change minute by minute, so two back-to-back calls can land
 * in different minutes. With the clock stopped, portfolio and summary see
 * exactly the same prices.
 */
describe(Caracteristica('Resumen del inicio'), () => {
    afterEach(async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(...ControlSteps.restored());
    });

    it(Escenario('el resumen del dashboard coincide con el portafolio', '@seguimiento', '@reloj'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que el reloj de la API está detenido en un miércoles de mercado', ControlSteps.clockStoppedAt('2026-11-18T16:00:00Z')),
            Y(
                '#actor tiene 2.000.000 COP, 3 ISA y 2 Credicorp',
                AccountSteps.withBalance('2000000', 'COP').andPosition('ISA-CO', 3).andPosition('BAP-PE', 2),
            ),
            Entonces('los totales del resumen del inicio deben ser los mismos del portafolio', SummarySteps.matchesThePortfolio()),
            Y('el resumen debe mostrar sus 5 movimientos más recientes', SummarySteps.showsRecentTransactions(5)),
        );
    });
});
