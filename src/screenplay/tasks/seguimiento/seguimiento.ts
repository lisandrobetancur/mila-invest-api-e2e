import { Task, the } from '@serenity-js/core';

import { type Consulta, Endpoints } from '../../contract/contract.generated';
import { Http } from '../../interactions/Http';
import { type ExpectedResponse, HttpStatus } from '../../support';
import { verificarLaRespuesta } from '../comun';

type FiltrosDeActividad = Consulta<'getTransactions'>;

/** Son consultas: sin `expectedResponse` por defecto. Los totales los guarda `RecordarElPortafolio`. */
export const ConsultarElPortafolio = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults their portfolio`,
        Http.get(Endpoints.getPortfolio),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );

export const ConsultarLaActividad = Object.assign(
    (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor consults their activity`,
            Http.get(Endpoints.getTransactions),
            ...verificarLaRespuesta(expectedStatus, expectedResponse),
        ),
    {
        filtrando: (
            filtros: FiltrosDeActividad,
            expectedStatus: number = HttpStatus.OK,
            expectedResponse?: ExpectedResponse,
        ): Task =>
            Task.where(
                the`#actor consults their activity filtered by ${filtros}`,
                Http.get(Endpoints.getTransactions, { consulta: filtros }),
                ...verificarLaRespuesta(expectedStatus, expectedResponse),
            ),
    },
);

export const ConsultarElResumen = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults their home summary`,
        Http.get(Endpoints.getDashboardSummary),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );
