/**
 * Control of the API's **global** state (`/_testing`): clock, market,
 * prices and reset. They affect every user, so they are only used in
 * `*.serial.spec.ts` specs, which run in the `api-serial` project, with one
 * worker and after the parallel project.
 *
 * Like every API task, they verify the status (`expectedStatus`, by default
 * the happy-path one) and, if requested, the content (`expectedResponse`).
 */
import { type Answerable, Question, Task, the } from '@serenity-js/core';

import { Paths } from '../../../api/paths';
import { ClockSchema, FrozenPriceSchema, MarketOverrideSchema } from '../../../api/schemas';
import { ApiCall } from '../../interactions/api';
import { type ExpectedResponse, HttpStatus, type StatusCode } from '../../support';
import { verifyResponse } from '../common';
import type { CountryCode } from '../setup/data';

const COUNTRIES: readonly CountryCode[] = ['CO', 'MX', 'PE'];

const setClock = (
    description: Answerable<string>,
    instant: Answerable<string | null>,
    expectedStatus: StatusCode,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        description,
        ...ApiCall.post(Paths.testingClock)
            .withBody(Question.fromObject({ now: instant }))
            .expecting(ClockSchema, HttpStatus.OK)
            .send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

export const StopClock = {
    /** At an ISO 8601 instant (`2026-11-21T15:00:00Z`). */
    at: (instant: string, expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        setClock(the`#actor stops the API clock at ${instant}`, instant, expectedStatus, expectedResponse),
    /** That many minutes from now: so that a token issued earlier expires. */
    minutesFromNow: (minutes: number, expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        setClock(
            the`#actor moves the API clock ${minutes} minutes ahead and stops it`,
            Question.about(`${minutes} minutes from now`, () => new Date(Date.now() + minutes * 60_000).toISOString()),
            expectedStatus,
            expectedResponse,
        ),
};

export const ReleaseClock = (expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    setClock(the`#actor releases the API clock`, null, expectedStatus, expectedResponse);

export const FreezePrice = {
    of: (instrument: string) => ({
        at: (price: string, expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            Task.where(
                the`#actor freezes the price of ${instrument} at ${price}`,
                ...ApiCall.post(Paths.testingPricesByInstrumentId)
                    .withBody({ price })
                    .withPathParams({ instrument_id: instrument })
                    .expecting(FrozenPriceSchema, HttpStatus.OK)
                    .send(),
                ...verifyResponse(expectedStatus, expectedResponse),
            ),
    }),
};

export const ReleasePrice = {
    of: (instrument: string, expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor releases the price of ${instrument}`,
            ...ApiCall.post(Paths.testingPricesByInstrumentId)
                .withBody({ price: null })
                .withPathParams({ instrument_id: instrument })
                .expecting(FrozenPriceSchema, HttpStatus.OK)
                .send(),
            ...verifyResponse(expectedStatus, expectedResponse),
        ),
};

const forceMarket = (
    country: CountryCode,
    alwaysOpen: boolean | null,
    how: string,
    expectedStatus: StatusCode = HttpStatus.OK,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        `#actor makes the ${country} market ${how}`,
        ...ApiCall.post(Paths.testingMarketByCountry)
            .withBody({ always_open: alwaysOpen })
            .withPathParams({ country })
            .expecting(MarketOverrideSchema, HttpStatus.OK)
            .send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

export const ForceMarket = {
    of: (country: CountryCode) => ({
        /** Closed outside the simulated trading hours of §8.1. */
        toFollowTradingHours: (expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            forceMarket(country, false, 'follow its trading hours', expectedStatus, expectedResponse),
        toStayAlwaysOpen: (expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            forceMarket(country, true, 'stay always open', expectedStatus, expectedResponse),
    }),
};

/** Truncates the database and runs the seed again. Wipes **everyone's** data. */
export const ResetData = (expectedStatus: StatusCode = HttpStatus.NoContent, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor resets the API data`,
        ...ApiCall.post(Paths.testingReset)
            .send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

/**
 * Leaves the API as it was found: clock released and markets back to their
 * default (`MARKET_ALWAYS_OPEN`). For the `afterEach` of the serial specs.
 */
export const RestoreControl = (...frozenPrices: string[]): Task =>
    Task.where(
        the`#actor returns the clock, the markets and the prices to normal`,
        ReleaseClock(),
        ...COUNTRIES.map((country) => forceMarket(country, null, 'go back to its default')),
        ...frozenPrices.map((instrument) => ReleasePrice.of(instrument)),
    );
