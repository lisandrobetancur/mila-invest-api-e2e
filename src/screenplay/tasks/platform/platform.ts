import { Task, the } from '@serenity-js/core';

import { Paths } from '../../../api/paths';
import { CountryListSchema, HealthSchema, LedgerCheckSchema, LoginResponseSchema } from '../../../api/schemas';
import { ApiCall } from '../../interactions/api';
import { type ExpectedResponse, HttpStatus, type StatusCode } from '../../support';
import { verifyResponse } from '../common';

export const CheckHealth = (expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor checks the health of the API`,
        ...ApiCall.get(Paths.health)
            .expecting(HealthSchema, HttpStatus.OK)
            .send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

export const ViewCountries = (expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults the available countries`,
        ...ApiCall.get(Paths.metaCountries)
            .expecting(CountryListSchema, HttpStatus.OK)
            .send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

/** Has no happy path: what is expected from an unknown route is the 404. */
export const RequestUnknownRoute = (
    expectedStatus: StatusCode = HttpStatus.NotFound,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        the`#actor asks for a route that does not exist`,
        ...ApiCall.get('/api/v1/this-route-does-not-exist').send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

/** A login with JSON cut in half. Has no happy path: what is expected is the 422. */
export const SendMalformedBody = (
    expectedStatus: StatusCode = HttpStatus.UnprocessableEntity,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        the`#actor sends a body that is not valid JSON`,
        ...ApiCall.post(Paths.authLogin)
            .withRawBody('{"email":')
            .expecting(LoginResponseSchema, HttpStatus.OK)
            .send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

/** `GET /_testing/ledger`: the double-entry invariants over the whole database. Read-only. */
export const VerifyLedger = (expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor checks the ledger invariants`,
        ...ApiCall.get(Paths.testingLedger)
            .expecting(LedgerCheckSchema, HttpStatus.OK)
            .send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );
