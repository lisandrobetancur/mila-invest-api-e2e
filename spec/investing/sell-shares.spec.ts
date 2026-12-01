import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, BalanceSteps, OrderSteps, PositionSteps, SellSteps } from '../../src/screenplay/steps';

describe(Caracteristica('Vender acciones a mercado'), () => {
    const withFiveIsa = AccountSteps.withoutBalance().andPosition('ISA-CO', 5);

    it(Escenario('una venta parcial acredita el neto y deja el resto de la posición', '@smoke', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene 5 acciones de ISA y nada de efectivo', withFiveIsa),
            Entonces('la venta de 2 debe quedar ejecutada por el bruto menos la comisión', SellSteps.isFilled('ISA-CO', 2)),
            Y('le deben quedar 3 acciones en la base', PositionSteps.isInDatabase('ISA-CO', 3)),
            Y(
                'el neto debe entrar a su cuenta, con una transacción de venta y otra de comisión',
                BalanceSteps.creditedTheLastSaleNet('COP'),
            ),
        );
    });

    it(Escenario('vender toda la posición la cierra', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene 5 acciones de ISA', withFiveIsa),
            Entonces('la venta de las 5 debe quedar ejecutada', SellSteps.isFilled('ISA-CO', 5)),
            Y('la posición ya no debe existir en la base', PositionSteps.isClosed('ISA-CO')),
        );
    });

    it(Escenario('no se puede vender más de lo que se tiene', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene 5 acciones de ISA', withFiveIsa),
            Entonces(
                'la venta de 6 debe rechazarse por posición insuficiente',
                SellSteps.isRejected('ISA-CO', 6, 'INSUFFICIENT_POSITION', { field: 'quantity', code: 'TOO_LARGE' }),
            ),
            Y(
                'no debe haber ninguna venta en la base y la posición debe seguir entera',
                OrderSteps.noSaleWasCreated(),
                PositionSteps.isInDatabase('ISA-CO', 5),
            ),
        );
    });
});
