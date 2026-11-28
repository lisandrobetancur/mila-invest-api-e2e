import { type Answerable, Question, Task, the } from '@serenity-js/core';

import type { RegisterResponse } from '../../../api/schemas';
import { Endpoints } from '../../contract/contract.generated';
import { Http } from '../../interactions/Http';
import { notas } from '../../notes/NotasDeSesion';
import { type ExpectedResponse, hasFields, HttpStatus } from '../../support';
import { siEsElCaminoFeliz, verificarLaRespuesta } from '../comun';
import { CuentaDemo, type DatosDeRegistro } from '../preparacion/datos';

/**
 * Tareas de acceso. Todas mandan su petición y verifican la respuesta en dos
 * pasos: el estado (`expectedStatus`, por defecto el del camino feliz) y, si se
 * pide, el contenido (`expectedResponse`). La misma tarea sirve para el error:
 *
 * ```ts
 * Registrarse.con(datos, HttpStatus.Conflict, hasFields({ code: 'AUTH_EMAIL_TAKEN' }))
 * ```
 *
 * Ninguna anota nada: lo que sigue (ids, tokens) lo guardan `RecordarLaSesion`,
 * `RecordarLosTokens` y `RecordarSuPerfil`.
 */

const revelado = (clave: 'refreshToken' | 'refreshAnterior' | 'password') =>
    Question.about(`the ${clave} of #actor`, async (actor) => (await actor.answer(notas().get(clave))).revelar());

export const Registrarse = {
    /** Por defecto espera 201 y que la respuesta refleje los datos enviados. */
    con: (
        datos: DatosDeRegistro,
        expectedStatus: number = HttpStatus.Created,
        expectedResponse: ExpectedResponse | undefined = siEsElCaminoFeliz(
            expectedStatus,
            HttpStatus.Created,
            hasFields<RegisterResponse>({
                user: {
                    email: datos.email,
                    full_name: datos.full_name,
                    country: datos.country,
                    document_type: datos.document_type as RegisterResponse['user']['document_type'],
                },
            }),
        ),
    ): Task =>
        Task.where(
            the`#actor registers an account as ${datos.email} (${datos.country}, ${datos.document_type})`,
            Http.post(Endpoints.postAuthRegister, datos),
            ...verificarLaRespuesta(expectedStatus, expectedResponse),
        ),
};

const iniciarSesion = (
    descripcion: Answerable<string>,
    email: Answerable<string>,
    password: Answerable<string>,
    expectedStatus: number,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        descripcion,
        Http.post(Endpoints.postAuthLogin, Question.fromObject({ email, password })),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );

export const IniciarSesion = {
    con: (email: string, password: string, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        iniciarSesion(the`#actor signs in as ${email}`, email, password, expectedStatus, expectedResponse),

    /** Con el email y la contraseña que quedaron en sus notas al crear su usuario. */
    conSusCredenciales: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        iniciarSesion(
            the`#actor signs in with their credentials`,
            notas().get('email'),
            revelado('password'),
            expectedStatus,
            expectedResponse,
        ),

    /** Con su email y una contraseña que no es la suya. */
    conUnaContrasenaIncorrecta: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        iniciarSesion(
            the`#actor signs in with a wrong password`,
            notas().get('email'),
            'NoEsLaClave-123',
            expectedStatus,
            expectedResponse,
        ),

    /** La cuenta sembrada de la API. Solo para el proyecto serial (ver `CuentaDemo`). */
    conLaCuentaDemo: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        iniciarSesion(
            the`#actor signs in with the demo account`,
            CuentaDemo.email,
            CuentaDemo.password,
            expectedStatus,
            expectedResponse,
        ),
};

export const ConsultarSuPerfil = Object.assign(
    (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor consults their profile`,
            Http.get(Endpoints.getMe),
            ...verificarLaRespuesta(expectedStatus, expectedResponse),
        ),
    {
        sinToken: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            Task.where(
                the`#actor consults their profile without a token`,
                Http.get(Endpoints.getMe, { token: null }),
                ...verificarLaRespuesta(expectedStatus, expectedResponse),
            ),
        conElToken: (token: string, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            Task.where(
                the`#actor consults their profile with the token ${token}`,
                Http.get(Endpoints.getMe, { token }),
                ...verificarLaRespuesta(expectedStatus, expectedResponse),
            ),
    },
);

const renovar = (
    descripcion: Answerable<string>,
    clave: 'refreshToken' | 'refreshAnterior',
    expectedStatus: number,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        descripcion,
        Http.post(Endpoints.postAuthRefresh, Question.fromObject({ refresh_token: revelado(clave) })),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );

export const RenovarLaSesion = Object.assign(
    /**
     * Antes de mandarlo deja su refresh token en `refreshAnterior`, para probar
     * después que ya no sirve. El par nuevo lo guarda `RecordarLosTokens`.
     */
    (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor refreshes their session with the refresh token`,
            notas().set('refreshAnterior', notas().get('refreshToken')),
            renovar(the`#actor sends their refresh token`, 'refreshToken', expectedStatus, expectedResponse),
        ),
    {
        /** Con el refresh token que ya se usó en la renovación anterior. */
        conElTokenAnterior: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            renovar(
                the`#actor tries to refresh with the refresh token already used`,
                'refreshAnterior',
                expectedStatus,
                expectedResponse,
            ),
        /** Con el refresh token vigente en sus notas (para probar que el logout lo invalidó). */
        conSuTokenActual: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            renovar(the`#actor tries to refresh with their refresh token`, 'refreshToken', expectedStatus, expectedResponse),
    },
);

export const CerrarSesion = (expectedStatus: number = HttpStatus.NoContent, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor signs out`,
        Http.post(Endpoints.postAuthLogout, Question.fromObject({ refresh_token: revelado('refreshToken') })),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );
