import { Ensure, equals } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, EsquemaDelEscenario, Y } from '../../src/gherkin/gherkin';
import { DepositSchema } from '../../src/api/schemas';
import { Amount, Balance, Count, TheResponseBody } from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import { ApiRejects, CreateTestUser, MakeDeposit, ViewBalances } from '../../src/screenplay/tasks';

describe(Caracteristica('Depositar dinero virtual'), () => {
    it(Escenario('un depósito sube el saldo, según la API y según la base', '@smoke', '@dinero'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta sin saldo', CreateTestUser.withoutBalance()),
            Cuando('deposita 1.500.000,50 COP', MakeDeposit.amount('1500000.50').in('COP')),
            Entonces(
                'la API registra el depósito',
                Ensure.that(TheResponseBody.was(DepositSchema), hasFields({ type: 'DEPOSIT', currency: 'COP' })),
                Ensure.that(Amount.of(TheResponseBody.was(DepositSchema).amount), equals('1500000.50')),
            ),
            Y(
                'su saldo disponible lo refleja en la API',
                ViewBalances(),
                Ensure.that(Amount.availableIn('COP'), equals('1500000.50')),
            ),
            Y(
                'y en la base: la cuenta y una transacción de depósito',
                Ensure.that(Balance.inDatabase('COP'), equals('1500000.50')),
                Ensure.that(Count.ofTransactions('DEPOSIT'), equals(1)),
            ),
        );
    });

    it(Escenario('un monto grande conserva todos sus dígitos', '@dinero'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta sin saldo', CreateTestUser.withoutBalance()),
            Cuando('deposita el máximo permitido menos un centavo', MakeDeposit.amount('99999999.99').in('COP')),
            Entonces(
                'la API devuelve el monto exacto, sin redondear',
                Ensure.that(TheResponseBody.was(DepositSchema), hasFields({ amount: '99999999.99' })),
            ),
            Y('la base guarda el mismo valor', Ensure.that(Balance.inDatabase('COP'), equals('99999999.99'))),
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
                    Dado('que #actor tiene una cuenta sin saldo', CreateTestUser.withoutBalance()),
                    Cuando(`deposita ${example.amount} COP`, MakeDeposit.amount(example.amount).in('COP', HttpStatus.UnprocessableEntity)),
                    Entonces('la API rechaza el monto', ApiRejects.with('VALIDATION_ERROR').inField('amount', example.field)),
                    Y(
                        'su saldo sigue en cero y no hay depósitos en la base',
                        Ensure.that(Balance.inDatabase('COP'), equals('0.00')),
                        Ensure.that(Count.ofTransactions('DEPOSIT'), equals(0)),
                    ),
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
                    Dado('que #actor tiene una cuenta', CreateTestUser.withoutBalance()),
                    Cuando(`deposita 100 ${currency}`, MakeDeposit.amount('100').in(currency, HttpStatus.UnprocessableEntity)),
                    Entonces(
                        'la API rechaza la moneda',
                        ApiRejects.with('VALIDATION_ERROR').inField('currency', 'NOT_ALLOWED'),
                    ),
                    Y('no hay depósitos en la base', Ensure.that(Count.ofTransactions('DEPOSIT'), equals(0))),
                );
            });
        }
    });
});
