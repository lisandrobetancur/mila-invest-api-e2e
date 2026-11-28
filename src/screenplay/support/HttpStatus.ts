/**
 * Los estados HTTP con nombre. Las tareas y los specs nunca escriben un
 * número: `RegisterAccount(datos, HttpStatus.Conflict, …)`.
 *
 * Además de los del patrón, están los que la API sí devuelve (tabla §7.3 de
 * `mila-invest-api/docs/api-contract.md`, ver `EstadoDelCodigo`): 422 para
 * `VALIDATION_ERROR`, `INSUFFICIENT_FUNDS` y `MARKET_CLOSED`, 413, 429 y 500.
 */
export const HttpStatus = {
    OK: 200,
    Created: 201,
    NoContent: 204,
    BadRequest: 400,
    Unauthorized: 401,
    Forbidden: 403,
    NotFound: 404,
    Conflict: 409,
    PayloadTooLarge: 413,
    UnprocessableEntity: 422,
    TooManyRequests: 429,
    InternalServerError: 500,
} as const;

/** `true` para un 2xx. */
export const isSuccessful = (status: number): boolean => status >= 200 && status < 300;
