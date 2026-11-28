import type { Expectation } from '@serenity-js/core';

/**
 * La expectativa sobre el cuerpo de una respuesta que una tarea recibe como
 * `expectedResponse`: `hasFields({ … })`, `property(…)`, `and(…)`.
 *
 * Es `any` a propósito: la misma tarea sirve para el camino feliz y para un
 * error, y cada uno tiene un cuerpo distinto.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ExpectedResponse = Expectation<any>;
