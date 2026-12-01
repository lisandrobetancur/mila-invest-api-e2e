import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, EsquemaDelEscenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, BalanceSteps, BuySteps, OrderSteps, PortfolioSteps } from '../../src/screenplay/steps';

describe(Caracteristica('Comprar acciones a mercado'), () => {
    it(Escenario('la compra descuenta el saldo y queda en la base', '@smoke', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta con 8.000.000 COP', AccountSteps.withBalance('8000000', 'COP')),
            Entonces('la compra de 2 acciones de ISA a mercado debe quedar ejecutada', BuySteps.isFilled('ISA-CO', 2)),
            Y('la orden debe quedar registrada en la base', OrderSteps.isRecordedInDatabase(2)),
            Y(
                'debe generar una transacción por el bruto y otra por la comisión, que suman el total',
                OrderSteps.hasTransactionsThatAddUp(),
            ),
            Y('la posición debe aparecer en su portafolio y en la base', PortfolioSteps.hasPosition('ISA-CO', 2)),
            Y(
                'el saldo debe bajar por el total, comisión incluida, según la API y según la base',
                BalanceSteps.droppedByLastOrderTotal('8000000', 'COP'),
            ),
        );
    });

    it(Escenario('sin saldo suficiente la compra se rechaza y no deja rastro', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene apenas 10.000 COP', AccountSteps.withBalance('10000', 'COP')),
            Entonces(
                'la compra de 2 acciones de ISA debe rechazarse por saldo insuficiente',
                BuySteps.isRejected('ISA-CO', 2, 'INSUFFICIENT_FUNDS', { field: 'quantity', code: 'TOO_LARGE' }),
            ),
            Y(
                'no debe crearse ninguna orden y su saldo debe seguir intacto',
                OrderSteps.noneWasCreated(),
                BalanceSteps.isInDatabase('10000', 'COP'),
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
                    Dado('que #actor tiene saldo', AccountSteps.withBalance('8000000', 'COP')),
                    Entonces(
                        `la compra de ${example.quantity} ISA debe rechazarse por cantidad ${example.reason}`,
                        BuySteps.isRejected('ISA-CO', example.quantity, 'VALIDATION_ERROR', {
                            field: 'quantity',
                            code: example.code,
                        }),
                    ),
                    Y('no debe crearse ninguna orden', OrderSteps.noneWasCreated()),
                );
            });
        }
    });

    it(Escenario('comprar un instrumento que no existe da 404', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene saldo', AccountSteps.withBalance('8000000', 'COP')),
            Entonces(
                'la compra de un instrumento inexistente debe rechazarse porque no se encuentra',
                BuySteps.isRejected('NOEXISTE-CO', 1, 'INSTRUMENT_NOT_FOUND'),
            ),
            Y('no debe crearse ninguna orden', OrderSteps.noneWasCreated()),
        );
    });
});
