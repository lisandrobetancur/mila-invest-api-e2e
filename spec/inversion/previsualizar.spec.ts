import { contain, Ensure, equals } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import type { OrderPreview } from '../../src/api/schemas';
import { Cantidad, Monto, TheResponseBody } from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import { CrearUsuarioDePrueba, LaApiRechaza, PrevisualizarLaOrden } from '../../src/screenplay/tasks';

const preview = () => TheResponseBody.was<OrderPreview>();

describe(Caracteristica('Previsualizar una orden'), () => {
    it(Escenario('el preview calcula comisión y total sin escribir nada', '@smoke', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene 8.000.000 COP', CrearUsuarioDePrueba.conSaldo('8000000', 'COP')),
            Cuando('previsualiza la compra de 2 ISA', PrevisualizarLaOrden.deCompra('ISA-CO').cantidad(2)),
            Entonces(
                've el bruto, la comisión mínima de COP 5.000 y el total',
                Ensure.that(preview(), hasFields({ currency: 'COP' })),
                Ensure.that(Monto.de(preview().gross), equals(Monto.producto(preview().estimated_price, 2))),
                Ensure.that(Monto.de(preview().commission), equals('5000.00')),
                Ensure.that(Monto.de(preview().total), equals(Monto.suma(preview().gross, preview().commission))),
            ),
            Y(
                'cuánto le quedaría disponible',
                Ensure.that(Monto.de(preview().available_after), equals(Monto.resta('8000000', preview().total))),
                Ensure.that(preview().warnings, contain('PRICE_MAY_CHANGE')),
            ),
            Y('no se creó ninguna orden en la base', Ensure.that(Cantidad.deOrdenes(), equals(0))),
        );
    });

    it(Escenario('el preview ya avisa si no alcanza el saldo', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene apenas 1.000 COP', CrearUsuarioDePrueba.conSaldo('1000', 'COP')),
            Cuando(
                'previsualiza la compra de 1 ISA',
                PrevisualizarLaOrden.deCompra('ISA-CO').cantidad(1, HttpStatus.UnprocessableEntity),
            ),
            Entonces(
                'la API le avisa que no le alcanza',
                LaApiRechaza.con('INSUFFICIENT_FUNDS').enElCampo('quantity', 'TOO_LARGE'),
            ),
        );
    });
});
