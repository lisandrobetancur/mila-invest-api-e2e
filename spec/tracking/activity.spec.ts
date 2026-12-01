import { containItemsWhereEachItem, Ensure, equals } from '@serenity-js/assertions';
import { List, type QuestionAdapter } from '@serenity-js/core';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { type Transaction, TransactionListSchema } from '../../src/api/schemas';
import { Amount, Count, notes, TheResponse, TheResponseBody } from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import {
    ApiRejects,
    BuyInstrument,
    CreateTestUser,
    MakeDeposit,
    RememberOrder,
    ViewActivity,
} from '../../src/screenplay/tasks';

const activity = () => TheResponseBody.was(TransactionListSchema);
const mostRecent = (): QuestionAdapter<Transaction> => List.of<Transaction>(activity().items).first();

describe(Caracteristica('Ver la actividad'), () => {
    const withOneBuyAndOneDeposit = [
        CreateTestUser.withBalance('8000000', 'COP'),
        BuyInstrument.withId('ISA-CO').quantity(2),
        RememberOrder(),
        MakeDeposit.amount('250000').in('COP'),
    ];

    it(Escenario('sin filtros lista todos sus movimientos, los mismos que hay en la base', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor compró ISA y depositó', ...withOneBuyAndOneDeposit),
            Cuando('consulta su actividad', ViewActivity()),
            Entonces(
                've tantos movimientos como transacciones tiene en la base',
                Ensure.that(TheResponse.itemCount(), equals(Count.ofTransactions())),
            ),
            Y('el más reciente es el depósito', Ensure.that(mostRecent(), hasFields({ type: 'DEPOSIT' }))),
        );
    });

    it(Escenario('filtrar por tipo muestra solo ese tipo', '@smoke', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor compró ISA y depositó', ...withOneBuyAndOneDeposit),
            Cuando('filtra su actividad por comisiones', ViewActivity.filteredBy({ type: 'FEE' })),
            Entonces(
                've solo la comisión de su compra',
                Ensure.that(activity().items, containItemsWhereEachItem(hasFields({ type: 'FEE' }))),
                Ensure.that(TheResponse.itemCount(), equals(1)),
                Ensure.that(mostRecent().order_id, equals(notes().get('lastOrder').id)),
                Ensure.that(Amount.of(mostRecent().amount), equals(Amount.minus('0', notes().get('lastOrder').commission))),
            ),
            Cuando('filtra por compras', ViewActivity.filteredBy({ type: 'BUY' })),
            Entonces(
                've solo la compra, como en la base',
                Ensure.that(activity().items, containItemsWhereEachItem(hasFields({ type: 'BUY' }))),
                Ensure.that(TheResponse.itemCount(), equals(Count.ofTransactions('BUY'))),
            ),
        );
    });

    it(Escenario('un rango de fechas futuro no trae nada', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor compró ISA y depositó', ...withOneBuyAndOneDeposit),
            Cuando('consulta su actividad desde 2099', ViewActivity.filteredBy({ from: '2099-01-01T00:00:00Z' })),
            Entonces(
                'la lista está vacía',
                Ensure.that(TheResponse.itemCount(), equals(0)),
                Ensure.that(activity(), hasFields({ next_cursor: null })),
            ),
        );
    });

    it(Escenario('una fecha mal escrita se rechaza', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta', CreateTestUser.withoutBalance()),
            Cuando('filtra su actividad desde "ayer"', ViewActivity.filteredBy({ from: 'ayer' }, HttpStatus.UnprocessableEntity)),
            Entonces('la API rechaza la fecha', ApiRejects.with('VALIDATION_ERROR').inField('from', 'INVALID_FORMAT')),
        );
    });
});
