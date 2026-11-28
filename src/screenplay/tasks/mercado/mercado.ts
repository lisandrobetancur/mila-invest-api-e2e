import { type Answerable, Question, Task, the } from '@serenity-js/core';

import { type Consulta, Endpoints } from '../../contract/contract.generated';
import { Http } from '../../interactions/Http';
import { notas } from '../../notes/NotasDeSesion';
import { type ExpectedResponse, HttpStatus } from '../../support';
import { verificarLaRespuesta } from '../comun';

type Filtros = Consulta<'getInstruments'>;
type Rango = NonNullable<Consulta<'getInstrumentsByIdPrices'>['range']>;

/** Son consultas: sin `expectedResponse` por defecto. El cursor lo guarda `RecordarLaSiguientePagina`. */
const listarInstrumentos = (
    descripcion: Answerable<string>,
    consulta: Filtros | ReturnType<typeof Question.about<Filtros>>,
    expectedStatus: number,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        descripcion,
        Http.get(Endpoints.getInstruments, { consulta }),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );

/** Lista los instrumentos, con los filtros del contrato (`country`, `type`, `q`, `limit`). */
export const ExplorarElMercado = {
    todo: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        listarInstrumentos(the`#actor browses the market`, {}, expectedStatus, expectedResponse),
    con: (filtros: Filtros, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        listarInstrumentos(the`#actor browses the market filtered by ${filtros}`, filtros, expectedStatus, expectedResponse),
};

/** La página siguiente a la última que guardó `RecordarLaSiguientePagina`, con su `next_cursor`. */
export const VerLaSiguientePagina = (
    limite: number,
    expectedStatus: number = HttpStatus.OK,
    expectedResponse?: ExpectedResponse,
): Task =>
    listarInstrumentos(
        the`#actor asks for the next page of ${limite}`,
        Question.about('the cursor of the next page', async (actor) => {
            const cursor = await actor.answer(notas().get('siguienteCursor'));
            if (cursor === null) throw new Error('La página anterior era la última: no hay next_cursor');
            return { cursor, limit: limite };
        }),
        expectedStatus,
        expectedResponse,
    );

export const VerElInstrumento = {
    conId: (id: string, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor views the details of ${id}`,
            Http.get(Endpoints.getInstrumentsById, { ruta: { id } }),
            ...verificarLaRespuesta(expectedStatus, expectedResponse),
        ),
};

export const VerLosPrecios = {
    de: (id: string) => ({
        enElRango: (rango: Rango, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            Task.where(
                the`#actor views the prices of ${id} over ${rango}`,
                Http.get(Endpoints.getInstrumentsByIdPrices, { ruta: { id }, consulta: { range: rango } }),
                ...verificarLaRespuesta(expectedStatus, expectedResponse),
            ),
        /** Un rango que el contrato no admite. */
        enUnRangoInvalido: (rango: string, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            Task.where(
                the`#actor asks for the prices of ${id} over ${rango}`,
                Http.get(Endpoints.getInstrumentsByIdPrices, { ruta: { id }, consulta: { range: rango as Rango } }),
                ...verificarLaRespuesta(expectedStatus, expectedResponse),
            ),
    }),
};
