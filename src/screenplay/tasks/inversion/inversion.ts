import { type Answerable, Task, the } from '@serenity-js/core';

import type { Order } from '../../../api/schemas';
import { Endpoints } from '../../contract/contract.generated';
import { Http } from '../../interactions/Http';
import { notas } from '../../notes/NotasDeSesion';
import { type ExpectedResponse, hasFields, HttpStatus } from '../../support';
import { siEsElCaminoFeliz, verificarLaRespuesta } from '../comun';

type Lado = 'BUY' | 'SELL';

const cuerpoDeLaOrden = (instrumento: string, lado: Lado, cantidad: number) => ({
    instrument_id: instrumento,
    side: lado,
    type: 'MARKET' as const,
    quantity: cantidad,
});

/**
 * El default de una orden: 201 y que la respuesta refleje lo que se pidió. El
 * `status` no entra: un 201 también puede ser una orden rechazada.
 */
const laOrdenPedida = (expectedStatus: number, instrumento: string, lado: Lado, cantidad: number) =>
    siEsElCaminoFeliz(
        expectedStatus,
        HttpStatus.Created,
        hasFields<Order>({ instrument_id: instrumento, side: lado, type: 'MARKET', quantity: cantidad }),
    );

/** Manda la orden. La orden aceptada la guarda `RecordarLaOrden`. */
const ordenar = (
    descripcion: Answerable<string>,
    instrumento: string,
    lado: Lado,
    cantidad: number,
    expectedStatus: number,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        descripcion,
        Http.post(Endpoints.postOrders, cuerpoDeLaOrden(instrumento, lado, cantidad)),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );

export const ComprarInstrumento = {
    conId: (instrumento: string) => ({
        cantidad: (
            cantidad: number,
            expectedStatus: number = HttpStatus.Created,
            expectedResponse: ExpectedResponse | undefined = laOrdenPedida(expectedStatus, instrumento, 'BUY', cantidad),
        ): Task =>
            ordenar(
                the`#actor buys ${cantidad} of ${instrumento} at market`,
                instrumento,
                'BUY',
                cantidad,
                expectedStatus,
                expectedResponse,
            ),
    }),
};

export const VenderInstrumento = {
    conId: (instrumento: string) => ({
        cantidad: (
            cantidad: number,
            expectedStatus: number = HttpStatus.Created,
            expectedResponse: ExpectedResponse | undefined = laOrdenPedida(expectedStatus, instrumento, 'SELL', cantidad),
        ): Task =>
            ordenar(
                the`#actor sells ${cantidad} of ${instrumento} at market`,
                instrumento,
                'SELL',
                cantidad,
                expectedStatus,
                expectedResponse,
            ),
    }),
};

const previsualizar = (
    instrumento: string,
    lado: Lado,
    cantidad: number,
    expectedStatus: number,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        the`#actor previews ${lado === 'BUY' ? 'buying' : 'selling'} ${cantidad} of ${instrumento}`,
        Http.post(Endpoints.postOrdersPreview, cuerpoDeLaOrden(instrumento, lado, cantidad)),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );

export const PrevisualizarLaOrden = {
    deCompra: (instrumento: string) => ({
        cantidad: (cantidad: number, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            previsualizar(instrumento, 'BUY', cantidad, expectedStatus, expectedResponse),
    }),
    deVenta: (instrumento: string) => ({
        cantidad: (cantidad: number, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            previsualizar(instrumento, 'SELL', cantidad, expectedStatus, expectedResponse),
    }),
};

export const ConsultarLaOrden = {
    /** `GET /orders/{id}` de la última orden que guardó `RecordarLaOrden`. */
    ultima: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor consults their last order`,
            Http.get(Endpoints.getOrdersById, { ruta: { id: notas().get('ultimaOrden').id } }),
            ...verificarLaRespuesta(expectedStatus, expectedResponse),
        ),
    conId: (id: string, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor consults the order ${id}`,
            Http.get(Endpoints.getOrdersById, { ruta: { id } }),
            ...verificarLaRespuesta(expectedStatus, expectedResponse),
        ),
};

export const ConsultarSusOrdenes = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults their orders`,
        Http.get(Endpoints.getOrders),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );
