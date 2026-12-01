import { type Answerable, Question, Task, the } from '@serenity-js/core';

import { Paths } from '../../../api/paths';
import { InstrumentDetailSchema, InstrumentListSchema, PriceHistorySchema } from '../../../api/schemas';
import type { Query } from '../../contract/contract.generated';
import { ApiCall } from '../../interactions/api';
import { notes } from '../../notes/SessionNotes';
import { type ExpectedResponse, HttpStatus, type StatusCode } from '../../support';
import { verifyResponse } from '../common';

type Filters = Query<'getInstruments'>;
type Range = NonNullable<Query<'getInstrumentsByIdPrices'>['range']>;

/** These are queries: no default `expectedResponse`. The cursor is saved by `RememberNextPage`. */
const listInstruments = (
    description: Answerable<string>,
    query: Filters | ReturnType<typeof Question.about<Filters>>,
    expectedStatus: StatusCode,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        description,
        ...ApiCall.get(Paths.instruments)
            .withQueryParams(query)
            .authenticated()
            .expecting(InstrumentListSchema, HttpStatus.OK)
            .send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

/** Lists the instruments, with the contract's filters (`country`, `type`, `q`, `limit`). */
export const BrowseMarket = {
    all: (expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        listInstruments(the`#actor browses the market`, {}, expectedStatus, expectedResponse),
    with: (filters: Filters, expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        listInstruments(the`#actor browses the market filtered by ${filters}`, filters, expectedStatus, expectedResponse),
};

/** The page after the last one saved by `RememberNextPage`, using its `next_cursor`. */
export const ViewNextPage = (
    limit: number,
    expectedStatus: StatusCode = HttpStatus.OK,
    expectedResponse?: ExpectedResponse,
): Task =>
    listInstruments(
        the`#actor asks for the next page of ${limit}`,
        Question.about('the cursor of the next page', async (actor) => {
            const cursor = await actor.answer(notes().get('nextCursor'));
            if (cursor === null) throw new Error('The previous page was the last one: there is no next_cursor');
            return { cursor, limit };
        }),
        expectedStatus,
        expectedResponse,
    );

export const ViewInstrument = {
    withId: (id: string, expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor views the details of ${id}`,
            ...ApiCall.get(Paths.instrumentById)
                .withPathParams({ id })
                .authenticated()
                .expecting(InstrumentDetailSchema, HttpStatus.OK)
                .send(),
            ...verifyResponse(expectedStatus, expectedResponse),
        ),
};

export const ViewPrices = {
    of: (id: string) => ({
        inRange: (range: Range, expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            Task.where(
                the`#actor views the prices of ${id} over ${range}`,
                ...ApiCall.get(Paths.instrumentPrices)
                    .withPathParams({ id })
                    .withQueryParams({ range })
                    .authenticated()
                    .expecting(PriceHistorySchema, HttpStatus.OK)
                    .send(),
                ...verifyResponse(expectedStatus, expectedResponse),
            ),
        /** A range the contract does not allow. */
        inInvalidRange: (range: string, expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            Task.where(
                the`#actor asks for the prices of ${id} over ${range}`,
                ...ApiCall.get(Paths.instrumentPrices)
                    .withPathParams({ id })
                    .withQueryParams({ range })
                    .authenticated()
                    .expecting(PriceHistorySchema, HttpStatus.OK)
                    .send(),
                ...verifyResponse(expectedStatus, expectedResponse),
            ),
    }),
};
