import { Ensure, equals } from '@serenity-js/assertions';

import { afterEach, describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { DashboardSummarySchema } from '../../src/api/schemas';
import { notes, TheResponse, TheResponseBody } from '../../src/screenplay/questions';
import {
    CreateTestUser,
    RememberPortfolio,
    RestoreControl,
    StopClock,
    ViewPortfolio,
    ViewSummary,
} from '../../src/screenplay/tasks';

/**
 * Serial: prices change minute by minute, so two back-to-back calls can land
 * in different minutes. With the clock stopped, portfolio and summary see
 * exactly the same prices.
 */
describe(Caracteristica('Resumen del inicio'), () => {
    afterEach(async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(RestoreControl());
    });

    it(Escenario('el resumen del dashboard coincide con el portafolio', '@seguimiento', '@reloj'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que el reloj de la API está detenido en un miércoles de mercado', StopClock.at('2026-11-18T16:00:00Z')),
            Y(
                '#actor tiene 2.000.000 COP, 3 ISA y 2 Credicorp',
                CreateTestUser.withBalance('2000000', 'COP').andPosition('ISA-CO', 3).andPosition('BAP-PE', 2),
            ),
            Y('vio su portafolio', ViewPortfolio(), RememberPortfolio()),
            Cuando('abre el resumen del inicio', ViewSummary()),
            Entonces(
                'los totales son los mismos del portafolio',
                Ensure.that(
                    TheResponseBody.was(DashboardSummarySchema).portfolio_summary,
                    equals(notes().get('portfolioSummary')),
                ),
            ),
            Y(
                'muestra sus 5 movimientos más recientes',
                Ensure.that(TheResponse.countAt('recent_transactions'), equals(5)),
            ),
        );
    });
});
