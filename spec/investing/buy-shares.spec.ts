import { Ensure, equals } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, EsquemaDelEscenario, Y } from '../../src/gherkin/gherkin';
import { OrderSchema } from '../../src/api/schemas';
import {
    Amount,
    Balance,
    Count,
    notes,
    type OrderRow,
    type PositionRow,
    Row,
    Rows,
    ThePortfolio,
    TheResponseBody,
} from '../../src/screenplay/questions';
import { hasFields, HttpStatus, Softly } from '../../src/screenplay/support';
import {
    ApiRejects,
    BuyInstrument,
    CreateTestUser,
    RememberOrder,
    VerifyOrderInDatabase,
    VerifyPositionInDatabase,
    ViewBalances,
    ViewPortfolio,
} from '../../src/screenplay/tasks';

const order = () => TheResponseBody.was(OrderSchema);

describe(Caracteristica('Comprar acciones a mercado'), () => {
    it(Escenario('la compra descuenta el saldo y queda en la base', '@smoke', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta con 8.000.000 COP', CreateTestUser.withBalance('8000000', 'COP')),
            Cuando('compra 2 acciones de ISA a mercado', BuyInstrument.withId('ISA-CO').quantity(2), RememberOrder()),
            Entonces(
                'la API responde que la orden quedó ejecutada',
                Softly.all(
                    Ensure.that(order().status, equals('FILLED')),
                    Ensure.that(order().side, equals('BUY')),
                    Ensure.that(Amount.of(order().total), equals(Amount.sum(order().gross, order().commission))),
                ),
            ),
            Y(
                'la orden quedó registrada en la base',
                Ensure.that(Count.ofOrders(), equals(1)),
                VerifyOrderInDatabase(hasFields<OrderRow>({ status: 'FILLED', quantity: '2' })),
                Ensure.that(Amount.of(Row.ofLastOrder().total), equals(Amount.of(notes().get('lastOrder').total))),
            ),
            Y(
                'generó una transacción por el bruto y otra por la comisión, que suman el total',
                Ensure.that(Rows.lastOrderTransactionTypes(), equals(['BUY', 'FEE'])),
                Ensure.that(Balance.movedByLastOrder(), equals(Amount.minus('0', notes().get('lastOrder').total))),
            ),
            Y(
                'la posición aparece en su portafolio y en la base',
                ViewPortfolio(),
                Ensure.that(ThePortfolio.positionIn('ISA-CO').quantity, equals(2)),
                VerifyPositionInDatabase('ISA-CO', hasFields<PositionRow>({ quantity: '2' })),
            ),
            Y(
                'el saldo bajó por el total, comisión incluida, según la API y según la base',
                ViewBalances(),
                Ensure.that(Amount.availableIn('COP'), equals(Amount.minus('8000000', notes().get('lastOrder').total))),
                Ensure.that(Balance.inDatabase('COP'), equals(Amount.minus('8000000', notes().get('lastOrder').total))),
            ),
        );
    });

    it(Escenario('sin saldo suficiente la compra se rechaza y no deja rastro', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene apenas 10.000 COP', CreateTestUser.withBalance('10000', 'COP')),
            Cuando('intenta comprar 2 acciones de ISA', BuyInstrument.withId('ISA-CO').quantity(2, HttpStatus.UnprocessableEntity)),
            Entonces(
                'la API rechaza la compra por saldo insuficiente',
                ApiRejects.with('INSUFFICIENT_FUNDS').inField('quantity', 'TOO_LARGE'),
            ),
            Y(
                'no se creó ninguna orden y su saldo sigue intacto',
                Ensure.that(Count.ofOrders(), equals(0)),
                Ensure.that(Balance.inDatabase('COP'), equals('10000.00')),
            ),
        );
    });

    describe(EsquemaDelEscenario('una cantidad inválida se rechaza antes de crear la orden'), () => {
        const examples = [
            { quantity: 0, code: 'TOO_SMALL', reason: 'cero' },
            { quantity: -3, code: 'TOO_SMALL', reason: 'negativa' },
            { quantity: 1.5, code: 'INVALID_FORMAT', reason: 'fraccionaria' },
            { quantity: 1_000_001, code: 'TOO_LARGE', reason: 'mayor que el máximo' },
        ] as const;

        for (const example of examples) {
            it(Escenario(`una cantidad ${example.reason} da ${example.code}`, '@inversion'), async ({ actorCalled }) => {
                await actorCalled('Licho').attemptsTo(
                    Dado('que #actor tiene saldo', CreateTestUser.withBalance('8000000', 'COP')),
                    Cuando(
                        `compra ${example.quantity} ISA`,
                        BuyInstrument.withId('ISA-CO').quantity(example.quantity, HttpStatus.UnprocessableEntity),
                    ),
                    Entonces(
                        'la API rechaza la cantidad',
                        ApiRejects.with('VALIDATION_ERROR').inField('quantity', example.code),
                    ),
                    Y('no quedó ninguna orden', Ensure.that(Count.ofOrders(), equals(0))),
                );
            });
        }
    });

    it(Escenario('comprar un instrumento que no existe da 404', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene saldo', CreateTestUser.withBalance('8000000', 'COP')),
            Cuando('compra un instrumento inexistente', BuyInstrument.withId('NOEXISTE-CO').quantity(1, HttpStatus.NotFound)),
            Entonces('la API dice que no lo encuentra', ApiRejects.with('INSTRUMENT_NOT_FOUND')),
            Y('no quedó ninguna orden', Ensure.that(Count.ofOrders(), equals(0))),
        );
    });
});
