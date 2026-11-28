/**
 * Control del estado **global** de la API (`/_testing`): reloj, mercado,
 * precios y reset. Afectan a todos los usuarios, así que solo se usan en
 * specs `*.serial.spec.ts`, que corren en el proyecto `api-serial`, con un
 * worker y después del proyecto paralelo.
 *
 * Como toda tarea de API, verifican el estado (`expectedStatus`, por defecto
 * el del camino feliz) y, si se pide, el contenido (`expectedResponse`).
 */
import { type Answerable, Question, Task, the } from '@serenity-js/core';

import { Endpoints } from '../../contract/contract.generated';
import { Http } from '../../interactions/Http';
import { type ExpectedResponse, HttpStatus } from '../../support';
import { verificarLaRespuesta } from '../comun';
import type { Pais } from '../preparacion/datos';

const PAISES: readonly Pais[] = ['CO', 'MX', 'PE'];

const fijarElReloj = (
    descripcion: Answerable<string>,
    instante: Answerable<string | null>,
    expectedStatus: number,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        descripcion,
        Http.post(Endpoints.postTestingClock, Question.fromObject({ now: instante })),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );

export const DetenerElReloj = {
    /** En un instante ISO 8601 (`2026-11-21T15:00:00Z`). */
    en: (instante: string, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        fijarElReloj(the`#actor stops the API clock at ${instante}`, instante, expectedStatus, expectedResponse),
    /** Tantos minutos después de ahora: para que venza un token emitido antes. */
    dentroDe: (minutos: number, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        fijarElReloj(
            the`#actor moves the API clock ${minutos} minutes ahead and stops it`,
            Question.about(`${minutos} minutes from now`, () => new Date(Date.now() + minutos * 60_000).toISOString()),
            expectedStatus,
            expectedResponse,
        ),
};

export const LiberarElReloj = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    fijarElReloj(the`#actor releases the API clock`, null, expectedStatus, expectedResponse);

export const CongelarElPrecio = {
    de: (instrumento: string) => ({
        en: (precio: string, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            Task.where(
                the`#actor freezes the price of ${instrumento} at ${precio}`,
                Http.post(Endpoints.postTestingPricesByInstrumentId, { price: precio }, { ruta: { instrument_id: instrumento } }),
                ...verificarLaRespuesta(expectedStatus, expectedResponse),
            ),
    }),
};

export const LiberarElPrecio = {
    de: (instrumento: string, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor releases the price of ${instrumento}`,
            Http.post(Endpoints.postTestingPricesByInstrumentId, { price: null }, { ruta: { instrument_id: instrumento } }),
            ...verificarLaRespuesta(expectedStatus, expectedResponse),
        ),
};

const forzarElMercado = (
    pais: Pais,
    siempreAbierto: boolean | null,
    como: string,
    expectedStatus: number = HttpStatus.OK,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        `#actor makes the ${pais} market ${como}`,
        Http.post(Endpoints.postTestingMarketByCountry, { always_open: siempreAbierto }, { ruta: { country: pais } }),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );

export const ForzarElMercado = {
    de: (pais: Pais) => ({
        /** Cerrado fuera del horario simulado de §8.1. */
        aRespetarSuHorario: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            forzarElMercado(pais, false, 'follow its trading hours', expectedStatus, expectedResponse),
        aEstarSiempreAbierto: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            forzarElMercado(pais, true, 'stay always open', expectedStatus, expectedResponse),
    }),
};

/** Trunca la base y vuelve a correr el seed. Borra los datos de **todos**. */
export const RestablecerLosDatos = (expectedStatus: number = HttpStatus.NoContent, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor resets the API data`,
        Http.post(Endpoints.postTestingReset),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );

/**
 * Deja la API como la encontró: reloj libre y mercados con su valor por
 * defecto (`MARKET_ALWAYS_OPEN`). Para el `afterEach` de los specs seriales.
 */
export const DevolverElControl = (...preciosCongelados: string[]): Task =>
    Task.where(
        the`#actor returns the clock, the markets and the prices to normal`,
        LiberarElReloj(),
        ...PAISES.map((pais) => forzarElMercado(pais, null, 'go back to its default')),
        ...preciosCongelados.map((instrumento) => LiberarElPrecio.de(instrumento)),
    );
