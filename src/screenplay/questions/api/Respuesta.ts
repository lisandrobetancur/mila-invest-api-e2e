import { Question, type QuestionAdapter } from '@serenity-js/core';
import { LastResponse } from '@serenity-js/rest';

/**
 * Preguntas sobre los **listados** de la última respuesta: cuántos elementos
 * trae y qué valores tiene un campo en cada uno. Son transformaciones; para
 * leer un campo se usa el cuerpo tipado (`TheResponseBody.was<T>()`), y para
 * el estado, `TheResponseStatus.was()`.
 */
export const Respuesta = {
    /** Cuántos elementos trae un listado (`items` paginado o un arreglo plano). */
    cantidadDeElementos: (): QuestionAdapter<number> =>
        Question.about('la cantidad de elementos de la respuesta', async (actor) => elementosDe(await actor.answer(LastResponse.body())).length),

    /** Cuántos elementos tiene el arreglo en una ruta del cuerpo: `cantidadEn('points')`. */
    cantidadEn: (ruta: string): QuestionAdapter<number> =>
        Question.about(`la cantidad de elementos en ${ruta}`, async (actor) => {
            const valor = leerCampo<unknown>(await actor.answer(LastResponse.body()), ruta);
            if (!Array.isArray(valor)) throw new Error(`${ruta} no es un arreglo: ${JSON.stringify(valor)}`);
            return valor.length;
        }),

    /** Los valores de un campo en cada elemento de un listado: `valoresDe('country')`. */
    valoresDe: <T = unknown>(campo: string): QuestionAdapter<T[]> =>
        Question.about(`los valores de ${campo} en el listado`, async (actor) =>
            elementosDe(await actor.answer(LastResponse.body())).map((elemento) => leerCampo<T>(elemento, campo)),
        ),
};

export function leerCampo<T>(raiz: unknown, ruta: string): T {
    let valor: unknown = raiz;
    for (const clave of ruta.split('.')) {
        if (valor === null || typeof valor !== 'object' || !(clave in valor)) {
            throw new Error(`La respuesta no tiene el campo ${ruta} (falta ${clave}): ${JSON.stringify(raiz)}`);
        }
        valor = (valor as Record<string, unknown>)[clave];
    }
    return valor as T;
}

export function elementosDe(cuerpo: unknown): unknown[] {
    if (Array.isArray(cuerpo)) return cuerpo;
    if (cuerpo !== null && typeof cuerpo === 'object' && Array.isArray((cuerpo as { items?: unknown }).items)) {
        return (cuerpo as { items: unknown[] }).items;
    }
    throw new Error(`La respuesta no es un listado: ${JSON.stringify(cuerpo)}`);
}
