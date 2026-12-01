import { Ensure, equals } from '@serenity-js/assertions';

import { afterEach, describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, EsquemaDelEscenario, Y } from '../../src/gherkin/gherkin';
import { LedgerCheckSchema, OrderPreviewSchema, OrderSchema } from '../../src/api/schemas';
import { Amount, Balance, TheResponseBody } from '../../src/screenplay/questions';
import { hasFields } from '../../src/screenplay/support';
import {
    BuyInstrument,
    CreateTestUser,
    FreezePrice,
    PreviewOrder,
    RestoreControl,
    VerifyLedger,
} from '../../src/screenplay/tasks';

/**
 * Serial: freezes ISA's price for everyone. With the price fixed, every amount
 * is computed by hand and compared exactly, cent by cent.
 *
 * ISA at 20,000.00 -> buys at 20,020.00 (0.10 % spread).
 * Commission in Colombia: 0.30 % of gross, minimum COP 5,000.
 */
const preview = () => TheResponseBody.was(OrderPreviewSchema);
const order = () => TheResponseBody.was(OrderSchema);
/** `executed_price` is null on a rejected order: `Amount` fails there, which is what we want. */
const executedPrice = () => order().as((placed) => placed.executed_price ?? 'no price');

describe(Caracteristica('Montos exactos con el precio congelado'), () => {
    afterEach(async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(RestoreControl('ISA-CO'));
    });

    describe(EsquemaDelEscenario('la comisión es el 0,30 % del bruto, con un mínimo de COP 5.000'), () => {
        const examples = [
            { quantity: 2, gross: '40040.00', commission: '5000.00', total: '45040.00', balance: '7954960.00', rule: 'el mínimo' },
            { quantity: 100, gross: '2002000.00', commission: '6006.00', total: '2008006.00', balance: '5991994.00', rule: 'el 0,30 %' },
        ] as const;

        for (const example of examples) {
            it(
                Escenario(`comprar ${example.quantity} ISA cobra ${example.rule} de comisión`, '@inversion', '@precios'),
                async ({ actorCalled }) => {
                    await actorCalled('Licho').attemptsTo(
                        Dado('que ISA cotiza a 20.000,00', FreezePrice.of('ISA-CO').at('20000.00')),
                        Y('#actor tiene 8.000.000 COP', CreateTestUser.withBalance('8000000', 'COP')),
                        Cuando(`previsualiza la compra de ${example.quantity}`, PreviewOrder.buying('ISA-CO').quantity(example.quantity)),
                        Entonces(
                            'el preview trae los montos calculados',
                            Ensure.that(Amount.of(preview().estimated_price), equals('20020.00')),
                            Ensure.that(Amount.of(preview().gross), equals(example.gross)),
                            Ensure.that(Amount.of(preview().commission), equals(example.commission)),
                            Ensure.that(Amount.of(preview().total), equals(example.total)),
                            Ensure.that(Amount.of(preview().available_after), equals(example.balance)),
                        ),
                        Cuando('confirma la compra', BuyInstrument.withId('ISA-CO').quantity(example.quantity)),
                        Entonces(
                            'la orden se ejecuta exactamente por esos montos',
                            Ensure.that(order(), hasFields({ status: 'FILLED' })),
                            Ensure.that(Amount.of(executedPrice()), equals('20020.00')),
                            Ensure.that(Amount.of(order().total), equals(example.total)),
                        ),
                        Y('en la base le queda exactamente lo que anticipó el preview', Ensure.that(Balance.inDatabase('COP'), equals(example.balance))),
                        Y(
                            'el ledger sigue cuadrando',
                            VerifyLedger(),
                            Ensure.that(TheResponseBody.was(LedgerCheckSchema), hasFields({ balanced: true })),
                        ),
                    );
                },
            );
        }
    });
});
