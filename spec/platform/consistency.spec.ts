import { Ensure, equals } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { LedgerCheckSchema, OrderDetailSchema } from '../../src/api/schemas';
import { Amount, Balance, Row, Rows, TheResponseBody, ThePortfolio } from '../../src/screenplay/questions';
import { hasFields } from '../../src/screenplay/support';
import {
    BuyInstrument,
    CreateTestUser,
    MakeDeposit,
    RememberOrder,
    SellInstrument,
    VerifyLedger,
    ViewBalances,
    ViewOrder,
    ViewPortfolio,
} from '../../src/screenplay/tasks';

const order = () => TheResponseBody.was(OrderDetailSchema);

describe(Caracteristica('La API y la base dicen lo mismo'), () => {
    it(Escenario('después de operar, saldos, órdenes y posiciones coinciden', '@smoke', '@plataforma'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado(
                'que #actor tiene 3.000.000 COP y 5 ISA',
                CreateTestUser.withBalance('3000000', 'COP').andPosition('ISA-CO', 5),
            ),
            Cuando(
                'deposita, vende 2 ISA y compra 4 Ecopetrol',
                MakeDeposit.amount('1000.25').in('COP'),
                SellInstrument.withId('ISA-CO').quantity(2),
                BuyInstrument.withId('ECOPETROL-CO').quantity(4),
                RememberOrder(),
            ),
            Entonces(
                'el saldo de la API es el de la base',
                ViewBalances(),
                Ensure.that(Amount.availableIn('COP'), equals(Balance.inDatabase('COP'))),
                Ensure.that(Amount.availableIn('MXN'), equals(Balance.inDatabase('MXN'))),
            ),
            Y(
                'la última orden de la API es la de la base',
                ViewOrder.last(),
                Ensure.that(order().status, equals(Row.ofLastOrder().status)),
                Ensure.that(order().instrument_id, equals(Row.ofLastOrder().instrument_id)),
                Ensure.that(Amount.of(order().total), equals(Amount.of(Row.ofLastOrder().total))),
                Ensure.that(Amount.of(order().commission), equals(Amount.of(Row.ofLastOrder().commission))),
            ),
            Y(
                'las posiciones del portafolio son las de la base',
                ViewPortfolio(),
                Ensure.that(ThePortfolio.positions(), equals(['ECOPETROL-CO:4', 'ISA-CO:3'])),
                Ensure.that(ThePortfolio.positions(), equals(Rows.ofPositions())),
            ),
            Y(
                'el ledger de doble partida cuadra',
                VerifyLedger(),
                Ensure.that(TheResponseBody.was(LedgerCheckSchema), hasFields({ balanced: true, mismatched_accounts: [] })),
            ),
        );
    });
});
