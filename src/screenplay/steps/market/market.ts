import { containItemsWhereEachItem, Ensure, equals, isGreaterThan, isLessThan, not } from '@serenity-js/assertions';
import { type Activity } from '@serenity-js/core';

import { type InstrumentDetail, InstrumentDetailSchema, InstrumentListSchema, PriceHistorySchema } from '../../../api/schemas';
import type { ErrorCode, Query } from '../../contract/contract.generated';
import { StatusOfErrorCode, TheResponseBody, TheResponseStatus } from '../../questions';
import { hasFields, HttpStatus, Softly } from '../../support';
import {
    ApiRejects,
    BrowseMarket,
    type CountryCode,
    RememberNextPage,
    ViewInstrument,
    ViewNextPage,
    ViewPrices,
} from '../../tasks';
import type { FieldError } from '../shared';

type Filters = Query<'getInstruments'>;
type Range = NonNullable<Query<'getInstrumentsByIdPrices'>['range']>;

const page = () => TheResponseBody.was(InstrumentListSchema);
const idsInPage = () => page().items.as((items) => items.map((item) => item.id)).describedAs('the ids in the page');
const nextCursor = () => page().as((list) => list.next_cursor).describedAs('the cursor of the next page');
const prices = () => TheResponseBody.was(PriceHistorySchema);

/** The API rejected the last request with that code, optionally on a field. */
const rejection = (code: ErrorCode, fieldError?: FieldError): ApiRejects =>
    fieldError === undefined ? ApiRejects.with(code) : ApiRejects.with(code).inField(fieldError.field, fieldError.code);

/**
 * The catalog is the seed's (13 instruments, sorted by country and ticker) and
 * no scenario modifies it: listing it is deterministic.
 */
export const MarketSteps = {
    /** Lists the market of a country and checks it holds exactly that many instruments, all of that country. */
    listsCountry: (country: CountryCode, count: number): Activity[] => [
        BrowseMarket.with({ country }),
        Softly.all(
            Ensure.that(page().items.length.describedAs('the number of instruments'), equals(count)),
            Ensure.that(
                page().items.describedAs('the instruments in the page'),
                containItemsWhereEachItem(hasFields({ country })),
            ),
        ),
    ],

    /**
     * Lists the market with those filters and checks it holds exactly those
     * instruments, in that order. With `lastPage`, also that there are no more pages.
     */
    listsExactly: (filters: Filters, ids: string[], options: { lastPage?: boolean } = {}): Activity[] => [
        BrowseMarket.with(filters),
        ...(options.lastPage
            ? [
                  Softly.all(
                      Ensure.that(idsInPage(), equals(ids)),
                      Ensure.that(nextCursor(), equals(null)),
                  ),
              ]
            : [Ensure.that(idsInPage(), equals(ids))]),
    ],

    /** Asks for the first page of that size: those instruments, and more pages after it. Remembers the cursor. */
    firstPageHas: (limit: number, ids: string[]): Activity[] => [
        BrowseMarket.with({ limit }),
        RememberNextPage(),
        Softly.all(
            Ensure.that(idsInPage(), equals(ids)),
            Ensure.that(nextCursor(), not(equals(null))),
        ),
    ],

    /** Asks for the page after the remembered one: those instruments. Remembers the new cursor. */
    nextPageHas: (limit: number, ids: string[]): Activity[] => [
        ViewNextPage(limit),
        RememberNextPage(),
        Ensure.that(idsInPage(), equals(ids)),
    ],

    /** Asks for the page after the remembered one: those instruments, and no more pages. */
    lastPageHas: (limit: number, ids: string[]): Activity[] => [
        ViewNextPage(limit),
        Softly.all(
            Ensure.that(idsInPage(), equals(ids)),
            Ensure.that(nextCursor(), equals(null)),
        ),
    ],

    /** Lists the market with those filters and checks the API rejects them with that code (and status). */
    rejectsFilters: (filters: Filters, code: ErrorCode, fieldError?: FieldError): Activity[] => [
        BrowseMarket.with(filters, StatusOfErrorCode[code]),
        rejection(code, fieldError),
    ],

    /** Browses the market without a session: the API asks to authenticate and returns no instruments. */
    isRefusedWithoutSession: (): Activity[] => [
        BrowseMarket.all(HttpStatus.Unauthorized),
        ApiRejects.with('AUTH_TOKEN_INVALID'),
        Ensure.that(TheResponseStatus.was(), equals(HttpStatus.Unauthorized)),
    ],
};

export const InstrumentSteps = {
    /** Opens the detail of an instrument and checks its card. */
    showsCard: (id: string, card: Partial<Pick<InstrumentDetail, 'ticker' | 'country' | 'type' | 'currency'>>): Activity[] => [
        ViewInstrument.withId(id),
        Ensure.that(TheResponseBody.was(InstrumentDetailSchema), hasFields<InstrumentDetail>(card)),
    ],

    /** Opens the detail of an instrument and checks the API rejects it with that code (and status). */
    isRejected: (id: string, code: ErrorCode, fieldError?: FieldError): Activity[] => [
        ViewInstrument.withId(id, StatusOfErrorCode[code]),
        rejection(code, fieldError),
    ],
};

export const PriceSteps = {
    /** Asks for the prices in a range: the series of that range, in that currency, with 1 to 400 points. */
    seriesIn: (id: string, range: Range, currency: InstrumentDetail['currency']): Activity[] => [
        ViewPrices.of(id).inRange(range),
        Softly.all(
            Ensure.that(prices().describedAs('the price series'), hasFields({ range, currency })),
            Ensure.that(prices().points.length.describedAs('the number of points'), isGreaterThan(0)),
            Ensure.that(prices().points.length.describedAs('the number of points'), isLessThan(401)),
        ),
    ],

    /** Asks for the prices in a range the contract does not allow: the API rejects it. */
    rejectsRange: (id: string, range: string, code: ErrorCode, fieldError?: FieldError): Activity[] => [
        ViewPrices.of(id).inInvalidRange(range, StatusOfErrorCode[code]),
        rejection(code, fieldError),
    ],

    /** Asks for the prices of an instrument and checks the API rejects it with that code (and status). */
    isRejected: (id: string, range: Range, code: ErrorCode): Activity[] => [
        ViewPrices.of(id).inRange(range, StatusOfErrorCode[code]),
        rejection(code),
    ],
};
