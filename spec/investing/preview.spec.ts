import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, OrderSteps, PreviewSteps } from '../../src/screenplay/steps';

describe(Caracteristica('Previsualizar una orden'), () => {
    it(Escenario('el preview calcula comisión y total sin escribir nada', '@smoke', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene 8.000.000 COP', AccountSteps.withBalance('8000000', 'COP')),
            Entonces(
                'el preview de la compra de 2 ISA debe mostrar el bruto, la comisión mínima de COP 5.000, el total y cuánto le quedaría disponible',
                PreviewSteps.isCalculated('ISA-CO', 2, { currency: 'COP', commission: '5000.00', balanceBefore: '8000000' }),
            ),
            Y('no debe crearse ninguna orden en la base', OrderSteps.noneWasCreated()),
        );
    });

    it(Escenario('el preview ya avisa si no alcanza el saldo', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene apenas 1.000 COP', AccountSteps.withBalance('1000', 'COP')),
            Entonces(
                'el preview de la compra de 1 ISA debe avisarle que no le alcanza',
                PreviewSteps.isRejected('ISA-CO', 1, 'INSUFFICIENT_FUNDS', { field: 'quantity', code: 'TOO_LARGE' }),
            ),
        );
    });
});
