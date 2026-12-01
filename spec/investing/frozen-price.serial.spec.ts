import { afterEach, describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, EsquemaDelEscenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, BalanceSteps, BuySteps, ControlSteps, OrderSteps, PreviewSteps } from '../../src/screenplay/steps';

/**
 * Serial: freezes ISA's price for everyone. With the price fixed, every amount
 * is computed by hand and compared exactly, cent by cent.
 *
 * ISA at 20,000.00 -> buys at 20,020.00 (0.10 % spread).
 * Commission in Colombia: 0.30 % of gross, minimum COP 5,000.
 */
describe(Caracteristica('Montos exactos con el precio congelado'), () => {
    afterEach(async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(...ControlSteps.restored('ISA-CO'));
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
                        Dado('que ISA cotiza a 20.000,00', ControlSteps.priceFrozen('ISA-CO', '20000.00')),
                        Y('#actor tiene 8.000.000 COP', AccountSteps.withBalance('8000000', 'COP')),
                        Entonces(
                            `el preview de la compra de ${example.quantity} debe traer los montos calculados`,
                            PreviewSteps.hasExactAmounts('ISA-CO', example.quantity, {
                                price: '20020.00',
                                gross: example.gross,
                                commission: example.commission,
                                total: example.total,
                                availableAfter: example.balance,
                            }),
                        ),
                        Y(
                            'al confirmar la compra, la orden debe ejecutarse exactamente por esos montos',
                            BuySteps.isFilledExactly('ISA-CO', example.quantity, { price: '20020.00', total: example.total }),
                        ),
                        Y(
                            'en la base le debe quedar exactamente lo que anticipó el preview',
                            BalanceSteps.isInDatabase(example.balance, 'COP'),
                        ),
                        Y('el ledger debe seguir cuadrando', OrderSteps.leftTheLedgerBalanced()),
                    );
                },
            );
        }
    });
});
