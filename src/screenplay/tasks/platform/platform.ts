import { Task, the } from '@serenity-js/core';

import { Paths } from '../../../api/paths';
import { CountryListSchema, HealthSchema, LedgerCheckSchema, LoginResponseSchema } from '../../../api/schemas';
import { Http } from '../../interactions/Http';
import { type ExpectedResponse, HttpStatus } from '../../support';
import { verifyResponse } from '../common';

export const CheckHealth = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor checks the health of the API`,
        Http.get(Paths.health, {
            schema: HealthSchema,
            successStatus: HttpStatus.OK,
        }),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

export const ViewCountries = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults the available countries`,
        Http.get(Paths.metaCountries, {
            schema: CountryListSchema,
            successStatus: HttpStatus.OK,
        }),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

/** Has no happy path: what is expected from an unknown route is the 404. */
export const RequestUnknownRoute = (
    expectedStatus: number = HttpStatus.NotFound,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        the`#actor asks for a route that does not exist`,
        Http.getOutsideContract('/api/v1/this-route-does-not-exist'),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

/** A login with JSON cut in half. Has no happy path: what is expected is the 422. */
export const SendMalformedBody = (
    expectedStatus: number = HttpStatus.UnprocessableEntity,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        the`#actor sends a body that is not valid JSON`,
        Http.postRaw(Paths.authLogin, '{"email":', {
            schema: LoginResponseSchema,
            successStatus: HttpStatus.OK,
        }),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

/** `GET /_testing/ledger`: the double-entry invariants over the whole database. Read-only. */
export const VerifyLedger = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor checks the ledger invariants`,
        Http.get(Paths.testingLedger, {
            schema: LedgerCheckSchema,
            successStatus: HttpStatus.OK,
        }),
        ...verifyResponse(expectedStatus, expectedResponse),
    );
