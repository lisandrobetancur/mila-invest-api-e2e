import { containItemsWhereEachItem, Ensure, equals } from '@serenity-js/assertions';
import { List, type QuestionAdapter } from '@serenity-js/core';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import type { Transaction, TransactionList } from '../../src/api/schemas';
import { Cantidad, Monto, notas, Respuesta, TheResponseBody } from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import {
    ComprarInstrumento,
    ConsultarLaActividad,
    CrearUsuarioDePrueba,
    Depositar,
    LaApiRechaza,
    RecordarLaOrden,
} from '../../src/screenplay/tasks';

const actividad = () => TheResponseBody.was<TransactionList>();
const elMasReciente = (): QuestionAdapter<Transaction> => List.of<Transaction>(actividad().items).first();

describe(Caracteristica('Ver la actividad'), () => {
    const conUnaCompraYUnDeposito = [
        CrearUsuarioDePrueba.conSaldo('8000000', 'COP'),
        ComprarInstrumento.conId('ISA-CO').cantidad(2),
        RecordarLaOrden(),
        Depositar.monto('250000').en('COP'),
    ];

    it(Escenario('sin filtros lista todos sus movimientos, los mismos que hay en la base', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor compró ISA y depositó', ...conUnaCompraYUnDeposito),
            Cuando('consulta su actividad', ConsultarLaActividad()),
            Entonces(
                've tantos movimientos como transacciones tiene en la base',
                Ensure.that(Respuesta.cantidadDeElementos(), equals(Cantidad.deTransacciones())),
            ),
            Y('el más reciente es el depósito', Ensure.that(elMasReciente(), hasFields({ type: 'DEPOSIT' }))),
        );
    });

    it(Escenario('filtrar por tipo muestra solo ese tipo', '@smoke', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor compró ISA y depositó', ...conUnaCompraYUnDeposito),
            Cuando('filtra su actividad por comisiones', ConsultarLaActividad.filtrando({ type: 'FEE' })),
            Entonces(
                've solo la comisión de su compra',
                Ensure.that(actividad().items, containItemsWhereEachItem(hasFields({ type: 'FEE' }))),
                Ensure.that(Respuesta.cantidadDeElementos(), equals(1)),
                Ensure.that(elMasReciente().order_id, equals(notas().get('ultimaOrden').id)),
                Ensure.that(Monto.de(elMasReciente().amount), equals(Monto.resta('0', notas().get('ultimaOrden').commission))),
            ),
            Cuando('filtra por compras', ConsultarLaActividad.filtrando({ type: 'BUY' })),
            Entonces(
                've solo la compra, como en la base',
                Ensure.that(actividad().items, containItemsWhereEachItem(hasFields({ type: 'BUY' }))),
                Ensure.that(Respuesta.cantidadDeElementos(), equals(Cantidad.deTransacciones('BUY'))),
            ),
        );
    });

    it(Escenario('un rango de fechas futuro no trae nada', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor compró ISA y depositó', ...conUnaCompraYUnDeposito),
            Cuando('consulta su actividad desde 2099', ConsultarLaActividad.filtrando({ from: '2099-01-01T00:00:00Z' })),
            Entonces(
                'la lista está vacía',
                Ensure.that(Respuesta.cantidadDeElementos(), equals(0)),
                Ensure.that(actividad(), hasFields({ next_cursor: null })),
            ),
        );
    });

    it(Escenario('una fecha mal escrita se rechaza', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta', CrearUsuarioDePrueba.sinSaldo()),
            Cuando('filtra su actividad desde "ayer"', ConsultarLaActividad.filtrando({ from: 'ayer' }, HttpStatus.UnprocessableEntity)),
            Entonces('la API rechaza la fecha', LaApiRechaza.con('VALIDATION_ERROR').enElCampo('from', 'INVALID_FORMAT')),
        );
    });
});
