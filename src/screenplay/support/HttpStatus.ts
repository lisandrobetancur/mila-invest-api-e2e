/**
 * Named HTTP statuses. Tasks and specs never write a number:
 * `SignUp.with(data, HttpStatus.Conflict, …)`.
 *
 * Besides the pattern's ones, there are those the API does return (table §7.3
 * of `mila-invest-api/docs/api-contract.md`, see `StatusOfErrorCode`): 422 for
 * `VALIDATION_ERROR`, `INSUFFICIENT_FUNDS` and `MARKET_CLOSED`, 413, 429 and 500.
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

/**
 * One of the named statuses: `HttpStatus.Created`, never a bare number. A
 * task's `expectedStatus` takes this type, so `999` does not compile.
 */
export type StatusCode = (typeof HttpStatus)[keyof typeof HttpStatus];

/** `true` for a 2xx. */
export const isSuccessful = (status: number): boolean => status >= 200 && status < 300;
