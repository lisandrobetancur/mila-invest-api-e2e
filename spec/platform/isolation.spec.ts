import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario } from '../../src/gherkin/gherkin';
import { AccountSteps, IsolationSteps, lastOrderId } from '../../src/screenplay/steps';

describe(Caracteristica('Cada usuario ve solo lo suyo'), () => {
    it(Escenario('la orden de otro usuario responde 404', '@plataforma'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado(
                'que #actor compró ISA',
                AccountSteps.withBalance('8000000', 'COP'),
                IsolationSteps.bought('ISA-CO', 1),
            ),
            Entonces('la orden debe ser suya', IsolationSteps.canSeeTheirLastOrder()),
        );
        const lichosOrder = await actorCalled('Licho').answer(lastOrderId());

        await actorCalled('Lucía').attemptsTo(
            Dado('que #actor tiene su propia cuenta', AccountSteps.withoutBalance()),
            Entonces(
                'al pedir la orden de Licho la API debe responder como si no existiera',
                IsolationSteps.orderOfAnotherUserIsHidden(lichosOrder),
            ),
        );
    });
});
