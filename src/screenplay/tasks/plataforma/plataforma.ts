import { Task, the } from '@serenity-js/core';

import { Endpoints } from '../../contract/contract.generated';
import { Http } from '../../interactions/Http';
import { type ExpectedResponse, HttpStatus } from '../../support';
import { verificarLaRespuesta } from '../comun';

export const ConsultarLaSalud = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor checks the health of the API`,
        Http.get(Endpoints.getHealth),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );

export const ConsultarLosPaises = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults the available countries`,
        Http.get(Endpoints.getMetaCountries),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );

/** No tiene camino feliz: lo que se espera de una ruta desconocida es el 404. */
export const PedirUnaRutaQueNoExiste = (
    expectedStatus: number = HttpStatus.NotFound,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        the`#actor asks for a route that does not exist`,
        Http.getFueraDelContrato('/api/v1/esta-ruta-no-existe'),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );

/** Un login con JSON cortado a la mitad. No tiene camino feliz: lo que se espera es el 422. */
export const EnviarUnCuerpoMalformado = (
    expectedStatus: number = HttpStatus.UnprocessableEntity,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        the`#actor sends a body that is not valid JSON`,
        Http.postCrudo(Endpoints.postAuthLogin, '{"email":'),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );

/** `GET /_testing/ledger`: las invariantes de la doble partida sobre toda la base. Solo lee. */
export const VerificarElLedger = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor checks the ledger invariants`,
        Http.get(Endpoints.getTestingLedger),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );
