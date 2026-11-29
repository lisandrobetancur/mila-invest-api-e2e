import { Ensure, equals, isFalse } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import type { Order } from '../../src/api/schemas';
import {
    Cantidad,
    Existe,
    type FilaDePosicion,
    Filas,
    Monto,
    notas,
    Saldo,
    TheResponseBody,
} from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import {
    CrearUsuarioDePrueba,
    LaApiRechaza,
    RecordarLaOrden,
    VenderInstrumento,
    VerificarLaPosicionEnLaBase,
} from '../../src/screenplay/tasks';

const orden = () => TheResponseBody.was<Order>();

describe(Caracteristica('Vender acciones a mercado'), () => {
    const conCincoIsa = CrearUsuarioDePrueba.sinSaldo().yLaPosicion('ISA-CO', 5);

    it(Escenario('una venta parcial acredita el neto y deja el resto de la posición', '@smoke', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene 5 acciones de ISA y nada de efectivo', conCincoIsa),
            Cuando('vende 2', VenderInstrumento.conId('ISA-CO').cantidad(2), RecordarLaOrden()),
            Entonces(
                'la venta queda ejecutada por el bruto menos la comisión',
                Ensure.that(orden(), hasFields({ status: 'FILLED', side: 'SELL' })),
                Ensure.that(Monto.de(orden().total), equals(Monto.resta(orden().gross, orden().commission))),
            ),
            Y(
                'le quedan 3 acciones en la base',
                VerificarLaPosicionEnLaBase('ISA-CO', hasFields<FilaDePosicion>({ quantity: '3' })),
            ),
            Y(
                'el neto entró a su cuenta, con una transacción de venta y otra de comisión',
                Ensure.that(Saldo.enLaBase('COP'), equals(Monto.de(notas().get('ultimaOrden').total))),
                Ensure.that(Filas.tiposDeTransaccionesDeLaUltimaOrden(), equals(['FEE', 'SELL'])),
            ),
        );
    });

    it(Escenario('vender toda la posición la cierra', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene 5 acciones de ISA', conCincoIsa),
            Cuando('vende las 5', VenderInstrumento.conId('ISA-CO').cantidad(5)),
            Entonces('la venta queda ejecutada', Ensure.that(orden(), hasFields({ status: 'FILLED' }))),
            Y('la posición ya no existe en la base', Ensure.that(Existe.laPosicionEn('ISA-CO'), isFalse())),
        );
    });

    it(Escenario('no se puede vender más de lo que se tiene', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene 5 acciones de ISA', conCincoIsa),
            Cuando('intenta vender 6', VenderInstrumento.conId('ISA-CO').cantidad(6, HttpStatus.UnprocessableEntity)),
            Entonces(
                'la API lo rechaza por posición insuficiente',
                LaApiRechaza.con('INSUFFICIENT_POSITION').enElCampo('quantity', 'TOO_LARGE'),
            ),
            Y(
                'no hay ninguna venta en la base y la posición sigue entera',
                Ensure.that(Cantidad.deOrdenes('SELL'), equals(0)),
                VerificarLaPosicionEnLaBase('ISA-CO', hasFields<FilaDePosicion>({ quantity: '5' })),
            ),
        );
    });
});
