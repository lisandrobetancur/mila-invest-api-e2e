import { contain, Ensure, equals } from '@serenity-js/assertions';
import { type Activity, type Answerable, type AnswersQuestions, type PerformsActivities, Question, Task, the } from '@serenity-js/core';

import {
    DepositSchema,
    InstrumentListSchema,
    LoginResponseSchema,
    OrderSchema,
    RegisterResponseSchema,
    type TestUserSchema,
    UserProfileSchema,
} from '../../api/schemas';
import type { CodigoDeCampo, CodigoDeError } from '../contract/contract.generated';
import { Secreto } from '../notes/Secreto';
import { notas } from '../notes/NotasDeSesion';
import { ErrorDeLaApi, EstadoDelCodigo, Portafolio, Respuesta, TheResponseBody, TheResponseStatus } from '../questions';
import type { ExpectedResponse } from '../support';

/** Un valor de la respuesta envuelto en `Secreto`, para que no salga en el reporte. */
export const secretoDe = (valor: Answerable<string>) =>
    Question.about('un valor secreto', async (actor: AnswersQuestions) => new Secreto(await actor.answer(valor)));

/**
 * Guarda el par de tokens de la última respuesta. `en` es dónde vienen:
 * en la raíz (`/auth/login`, `/auth/refresh`) o bajo `tokens` (`/auth/register`).
 */
export const guardarLosTokens = (en: '' | 'tokens.' = ''): Activity[] => [
    notas().set('accessToken', secretoDe(Respuesta.campo<string>(`${en}access_token`))),
    notas().set('refreshToken', secretoDe(Respuesta.campo<string>(`${en}refresh_token`))),
];

/**
 * Agrupa en un solo paso del reporte las notas de la sesión del actor (id,
 * email, contraseña, tokens). Son notas en memoria, no peticiones: sin el
 * grupo, cada una sale como un paso suelto "#actor takes notes: …".
 */
export const AnotarLaSesion = (...notasDeLaSesion: Activity[]): Task =>
    Task.where('#actor anota su sesión', ...notasDeLaSesion);

/**
 * Lo que toda tarea de API hace después de mandar su petición, en dos pasos
 * separados: primero el estado, después (si se pidió) el contenido.
 *
 * ```ts
 * Task.where(the`#actor registers an account`,
 *     Http.post(Endpoints.postAuthRegister, datos),
 *     ...verificarLaRespuesta(expectedStatus, expectedResponse),
 * )
 * ```
 */
export const verificarLaRespuesta = (expectedStatus: number, expectedResponse?: ExpectedResponse): Activity[] => [
    Ensure.that(TheResponseStatus.was(), equals(expectedStatus)),
    ...(expectedResponse ? [Ensure.that(TheResponseBody.was(), expectedResponse)] : []),
];

/** El `expectedResponse` por defecto de una tarea: solo aplica si se espera el estado del camino feliz. */
export const siEsElCaminoFeliz = (
    expectedStatus: number,
    estadoFeliz: number,
    esperado: ExpectedResponse,
): ExpectedResponse | undefined => (expectedStatus === estadoFeliz ? esperado : undefined);

// ---------- guardar datos de la última respuesta ----------
//
// Las tareas de API no anotan nada: mandan, y verifican estado y contenido.
// Lo que un paso posterior necesita (ids, tokens, la orden) lo guarda una de
// estas tareas, que lee el cuerpo **validado** contra su esquema.

type EsquemaDeSesion = typeof RegisterResponseSchema | typeof TestUserSchema;

/**
 * Guarda el usuario y el par de tokens de un registro (`POST /auth/register`)
 * o de un usuario de prueba (`POST /_testing/users`), que responden igual. La
 * contraseña no viene en la respuesta: es la que se envió.
 */
export const RecordarLaSesion = (password: string, esquema: EsquemaDeSesion = RegisterResponseSchema): Task => {
    const sesion = () => TheResponseBody.parsedAs(esquema);
    return Task.where(
        the`#actor remembers their new session`,
        notas().set('usuarioId', sesion().user.id),
        notas().set('email', sesion().user.email),
        notas().set('password', new Secreto(password)),
        notas().set('accessToken', secretoDe(sesion().tokens.access_token)),
        notas().set('refreshToken', secretoDe(sesion().tokens.refresh_token)),
    );
};

/** Guarda el par de tokens de un login o de una renovación (`/auth/login`, `/auth/refresh`). */
export const RecordarLosTokens = (): Task =>
    Task.where(
        the`#actor remembers their new tokens`,
        notas().set('accessToken', secretoDe(TheResponseBody.parsedAs(LoginResponseSchema).access_token)),
        notas().set('refreshToken', secretoDe(TheResponseBody.parsedAs(LoginResponseSchema).refresh_token)),
    );

/** Guarda el id y el email del perfil consultado (`GET /me`). */
export const RecordarSuPerfil = (): Task =>
    Task.where(
        the`#actor remembers their profile`,
        notas().set('usuarioId', TheResponseBody.parsedAs(UserProfileSchema).id),
        notas().set('email', TheResponseBody.parsedAs(UserProfileSchema).email),
    );

/** Guarda en `ultimaOrden` la orden que la API acaba de aceptar (`POST /orders`). */
export const RecordarLaOrden = (): Task =>
    Task.where(the`#actor remembers the order`, notas().set('ultimaOrden', TheResponseBody.parsedAs(OrderSchema)));

/** Guarda en `ultimoDeposito` el depósito que la API acaba de aceptar. */
export const RecordarElDeposito = (): Task =>
    Task.where(the`#actor remembers the deposit`, notas().set('ultimoDeposito', TheResponseBody.parsedAs(DepositSchema)));

/** Guarda en `resumenDelPortafolio` los totales del portafolio consultado (`GET /portfolio`). */
export const RecordarElPortafolio = (): Task =>
    Task.where(the`#actor remembers the portfolio totals`, notas().set('resumenDelPortafolio', Portafolio.resumen()));

/** Guarda el `next_cursor` de la página de instrumentos listada, para `VerLaSiguientePagina`. */
export const RecordarLaSiguientePagina = (): Task =>
    Task.where(
        the`#actor remembers where the next page starts`,
        notas().set(
            'siguienteCursor',
            TheResponseBody.parsedAs(InstrumentListSchema).as((pagina) => pagina.next_cursor),
        ),
    );

/**
 * La API rechazó la última petición con un código de error del contrato: el
 * estado es el que corresponde a ese código, el cuerpo es un `Problem` y el
 * tipo de contenido es `application/problem+json`.
 *
 * ```ts
 * Entonces('la API rechaza la compra', LaApiRechaza.con('INSUFFICIENT_FUNDS'))
 * Entonces('la cantidad es inválida', LaApiRechaza.con('VALIDATION_ERROR').enElCampo('quantity', 'TOO_SMALL'))
 * ```
 */
export class LaApiRechaza extends Task {
    static con(codigo: CodigoDeError): LaApiRechaza {
        return new LaApiRechaza(codigo, []);
    }

    private constructor(
        private readonly codigo: CodigoDeError,
        private readonly campos: readonly string[],
    ) {
        super(`#actor ve que la API rechaza la petición con ${codigo}`);
    }

    /** Además, el `Problem` trae ese error en ese campo. */
    enElCampo(campo: string, codigo: CodigoDeCampo): LaApiRechaza {
        return new LaApiRechaza(this.codigo, [...this.campos, `${campo}:${codigo}`]);
    }

    override async performAs(actor: PerformsActivities): Promise<void> {
        await actor.attemptsTo(
            Ensure.that(ErrorDeLaApi.codigo(), equals(this.codigo)),
            Ensure.that(Respuesta.estado(), equals(EstadoDelCodigo[this.codigo])),
            Ensure.that(ErrorDeLaApi.tipoDeContenido(), equals('application/problem+json')),
            ...this.campos.map((campo) => Ensure.that(ErrorDeLaApi.camposConError(), contain(campo))),
        );
    }
}
