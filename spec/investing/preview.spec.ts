import { contain, Ensure, equals } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { OrderPreviewSchema } from '../../src/api/schemas';
import { Amount, Count, TheResponseBody } from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import { ApiRejects, CreateTestUser, PreviewOrder } from '../../src/screenplay/tasks';

const preview = () => TheResponseBody.was(OrderPreviewSchema);

describe(Caracteristica('Previsualizar una orden'), () => {
    it(Escenario('el preview calcula comisión y total sin escribir nada', '@smoke', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene 8.000.000 COP', CreateTestUser.withBalance('8000000', 'COP')),
            Cuando('previsualiza la compra de 2 ISA', PreviewOrder.buying('ISA-CO').quantity(2)),
            Entonces(
                've el bruto, la comisión mínima de COP 5.000 y el total',
                Ensure.that(preview(), hasFields({ currency: 'COP' })),
                Ensure.that(Amount.of(preview().gross), equals(Amount.product(preview().estimated_price, 2))),
                Ensure.that(Amount.of(preview().commission), equals('5000.00')),
                Ensure.that(Amount.of(preview().total), equals(Amount.sum(preview().gross, preview().commission))),
            ),
            Y(
                'cuánto le quedaría disponible',
                Ensure.that(Amount.of(preview().available_after), equals(Amount.minus('8000000', preview().total))),
                Ensure.that(preview().warnings, contain('PRICE_MAY_CHANGE')),
            ),
            Y('no se creó ninguna orden en la base', Ensure.that(Count.ofOrders(), equals(0))),
        );
    });

    it(Escenario('el preview ya avisa si no alcanza el saldo', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene apenas 1.000 COP', CreateTestUser.withBalance('1000', 'COP')),
            Cuando(
                'previsualiza la compra de 1 ISA',
                PreviewOrder.buying('ISA-CO').quantity(1, HttpStatus.UnprocessableEntity),
            ),
            Entonces(
                'la API le avisa que no le alcanza',
                ApiRejects.with('INSUFFICIENT_FUNDS').inField('quantity', 'TOO_LARGE'),
            ),
        );
    });
});
