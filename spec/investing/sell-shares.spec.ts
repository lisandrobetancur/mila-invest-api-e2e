import { Ensure, equals, isFalse } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { OrderSchema } from '../../src/api/schemas';
import {
    Amount,
    Balance,
    Count,
    Exists,
    notes,
    type PositionRow,
    Rows,
    TheResponseBody,
} from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import {
    ApiRejects,
    CreateTestUser,
    RememberOrder,
    SellInstrument,
    VerifyPositionInDatabase,
} from '../../src/screenplay/tasks';

const order = () => TheResponseBody.was(OrderSchema);

describe(Caracteristica('Vender acciones a mercado'), () => {
    const withFiveIsa = CreateTestUser.withoutBalance().andPosition('ISA-CO', 5);

    it(Escenario('una venta parcial acredita el neto y deja el resto de la posición', '@smoke', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene 5 acciones de ISA y nada de efectivo', withFiveIsa),
            Cuando('vende 2', SellInstrument.withId('ISA-CO').quantity(2), RememberOrder()),
            Entonces(
                'la venta queda ejecutada por el bruto menos la comisión',
                Ensure.that(order(), hasFields({ status: 'FILLED', side: 'SELL' })),
                Ensure.that(Amount.of(order().total), equals(Amount.minus(order().gross, order().commission))),
            ),
            Y(
                'le quedan 3 acciones en la base',
                VerifyPositionInDatabase('ISA-CO', hasFields<PositionRow>({ quantity: '3' })),
            ),
            Y(
                'el neto entró a su cuenta, con una transacción de venta y otra de comisión',
                Ensure.that(Balance.inDatabase('COP'), equals(Amount.of(notes().get('lastOrder').total))),
                Ensure.that(Rows.lastOrderTransactionTypes(), equals(['FEE', 'SELL'])),
            ),
        );
    });

    it(Escenario('vender toda la posición la cierra', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene 5 acciones de ISA', withFiveIsa),
            Cuando('vende las 5', SellInstrument.withId('ISA-CO').quantity(5)),
            Entonces('la venta queda ejecutada', Ensure.that(order(), hasFields({ status: 'FILLED' }))),
            Y('la posición ya no existe en la base', Ensure.that(Exists.positionIn('ISA-CO'), isFalse())),
        );
    });

    it(Escenario('no se puede vender más de lo que se tiene', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene 5 acciones de ISA', withFiveIsa),
            Cuando('intenta vender 6', SellInstrument.withId('ISA-CO').quantity(6, HttpStatus.UnprocessableEntity)),
            Entonces(
                'la API lo rechaza por posición insuficiente',
                ApiRejects.with('INSUFFICIENT_POSITION').inField('quantity', 'TOO_LARGE'),
            ),
            Y(
                'no hay ninguna venta en la base y la posición sigue entera',
                Ensure.that(Count.ofOrders('SELL'), equals(0)),
                VerifyPositionInDatabase('ISA-CO', hasFields<PositionRow>({ quantity: '5' })),
            ),
        );
    });
});
