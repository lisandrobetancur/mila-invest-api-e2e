import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, EsquemaDelEscenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, BalanceSteps, DepositSteps } from '../../src/screenplay/steps';

describe(Caracteristica('Depositar dinero virtual'), () => {
    it(Escenario('un depósito sube el saldo, según la API y según la base', '@smoke', '@dinero'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta sin saldo', AccountSteps.withoutBalance()),
            Entonces('el depósito de 1.500.000,50 COP debe quedar registrado', DepositSteps.isRegistered('1500000.50', 'COP')),
            Y('su saldo disponible debe reflejarlo en la API', DepositSteps.availableBalanceIs('1500000.50', 'COP')),
            Y(
                'la base debe tener la cuenta con ese saldo y una transacción de depósito',
                DepositSteps.isRecordedInDatabase('1500000.50', 'COP'),
            ),
        );
    });

    it(Escenario('un monto grande conserva todos sus dígitos', '@dinero'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta sin saldo', AccountSteps.withoutBalance()),
            Entonces(
                'el depósito del máximo permitido menos un centavo debe devolver el monto exacto, sin redondear',
                DepositSteps.keepsExactAmount('99999999.99', 'COP'),
            ),
            Y('la base debe guardar el mismo valor', BalanceSteps.isInDatabase('99999999.99', 'COP')),
        );
    });

    describe(EsquemaDelEscenario('los montos inválidos se rechazan y no mueven el saldo'), () => {
        const examples = [
            { amount: '0', field: 'TOO_SMALL', reason: 'cero' },
            { amount: '-5000', field: 'TOO_SMALL', reason: 'negativo' },
            { amount: '10.555', field: 'INVALID_FORMAT', reason: 'con más de 2 decimales' },
            { amount: '100000000.01', field: 'TOO_LARGE', reason: 'por encima del máximo por depósito' },
        ] as const;

        for (const example of examples) {
            it(Escenario(`un monto ${example.reason} da ${example.field}`, '@dinero'), async ({ actorCalled }) => {
                await actorCalled('Licho').attemptsTo(
                    Dado('que #actor tiene una cuenta sin saldo', AccountSteps.withoutBalance()),
                    Entonces(
                        `el depósito de ${example.amount} COP debe rechazarse por monto ${example.reason}`,
                        DepositSteps.isRejected(example.amount, 'COP', 'VALIDATION_ERROR', { field: 'amount', code: example.field }),
                    ),
                    Y('su saldo debe seguir en cero, sin depósitos en la base', DepositSteps.leftNoTrace('COP')),
                );
            });
        }
    });

    describe(EsquemaDelEscenario('solo se deposita en las monedas de usuario'), () => {
        // The original request expected 404; the API answers 422 on the path
        // parameter (see docs/api-notes.md, "Pedidos al equipo de la API").
        for (const currency of ['USD', 'ARS']) {
            it(Escenario(`depositar en ${currency} se rechaza`, '@dinero'), async ({ actorCalled }) => {
                await actorCalled('Licho').attemptsTo(
                    Dado('que #actor tiene una cuenta', AccountSteps.withoutBalance()),
                    Entonces(
                        `el depósito de 100 ${currency} debe rechazarse por moneda no permitida`,
                        DepositSteps.isRejected('100', currency, 'VALIDATION_ERROR', { field: 'currency', code: 'NOT_ALLOWED' }),
                    ),
                    Y('no debe haber depósitos en la base', DepositSteps.noneWasRecorded()),
                );
            });
        }
    });
});
