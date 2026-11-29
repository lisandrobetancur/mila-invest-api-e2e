/**
 * Verificaciones en la base de la API, con el mismo patrón de las tareas de
 * API: primero que el registro **exista**, después su contenido
 * (`expectedRecord`), en dos pasos separados.
 *
 * ```ts
 * VerificarElUsuarioEnLaBase(datos)
 * VerificarLaOrdenEnLaBase(hasFields<FilaDeOrden>({ status: 'FILLED', quantity: '2' }))
 * ```
 *
 * Todas miran los datos **del actor** (su `usuarioId` y su `ultimaOrden` en
 * las notas). La base devuelve `NUMERIC` y `BIGINT` como texto: una cantidad
 * se espera como `'2'`, y un monto se compara con `Monto`, no acá.
 *
 * La API confirma después del commit, así que no hace falta `Ensure.eventually`.
 */
import { Ensure, isPresent } from '@serenity-js/assertions';
import { type Answerable, Task, the } from '@serenity-js/core';

import { FilaOpcional, type FilaDeUsuario } from '../../questions/db';
import { type ExpectedRecord, hasFields } from '../../support';
import type { DatosDeRegistro } from '../preparacion/datos';

/** Por defecto espera que la fila refleje los datos con los que se registró. */
export const VerificarElUsuarioEnLaBase = (
    datos: DatosDeRegistro,
    expectedRecord: ExpectedRecord = hasFields<FilaDeUsuario>({
        email: datos.email,
        full_name: datos.full_name,
        country: datos.country,
        document_type: datos.document_type,
        document_last4: datos.document_number.slice(-4),
    }),
): Task =>
    Task.where(
        the`#actor verifies the user ${datos.email} was persisted`,
        Ensure.that(FilaOpcional.delUsuario(), isPresent()),
        Ensure.that(FilaOpcional.delUsuario(), expectedRecord),
    );

/** La última orden que guardó `RecordarLaOrden`. */
export const VerificarLaOrdenEnLaBase = (expectedRecord: ExpectedRecord): Task =>
    Task.where(
        the`#actor verifies their last order was persisted`,
        Ensure.that(FilaOpcional.deLaUltimaOrden(), isPresent()),
        Ensure.that(FilaOpcional.deLaUltimaOrden(), expectedRecord),
    );

export const VerificarLaPosicionEnLaBase = (instrumento: Answerable<string>, expectedRecord: ExpectedRecord): Task =>
    Task.where(
        the`#actor verifies their position in ${instrumento} was persisted`,
        Ensure.that(FilaOpcional.deLaPosicionEn(instrumento), isPresent()),
        Ensure.that(FilaOpcional.deLaPosicionEn(instrumento), expectedRecord),
    );
