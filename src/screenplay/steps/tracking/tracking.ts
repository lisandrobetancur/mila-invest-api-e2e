import { containItemsWhereEachItem, Ensure, equals } from '@serenity-js/assertions';
import { type Activity, List, type QuestionAdapter } from '@serenity-js/core';

import {
    DashboardSummarySchema,
    type Portfolio,
    PortfolioSchema,
    type Transaction,
    TransactionListSchema,
} from '../../../api/schemas';
import type { ErrorCode, Query } from '../../contract/contract.generated';
import { Amount, Count, notes, type PositionRow, Rows, StatusOfErrorCode, ThePortfolio, TheResponseBody } from '../../questions';
import { hasFields, Softly } from '../../support';
import {
    ApiRejects,
    MakeDeposit,
    RememberPortfolio,
    VerifyPositionInDatabase,
    ViewActivity,
    ViewPortfolio,
    ViewSummary,
} from '../../tasks';
import type { CurrencyCode } from '../../tasks';
import type { FieldError } from '../shared';

type ActivityFilters = Query<'getTransactions'>;
type TransactionType = Transaction['type'];
type AllocationRow = Portfolio['allocation'][number];

const portfolio = () => TheResponseBody.was(PortfolioSchema);
const firstAllocationRow = (): QuestionAdapter<AllocationRow> => List.of<AllocationRow>(portfolio().allocation).first();
const activity = () => TheResponseBody.was(TransactionListSchema);
const mostRecent = (): QuestionAdapter<Transaction> => List.of<Transaction>(activity().items).first();
const summary = () => TheResponseBody.was(DashboardSummarySchema);

export const PortfolioSteps = {
    /** Fetches the portfolio and checks the position, in the API and in the database. */
    hasPosition: (instrument: string, quantity: number): Activity[] => [
        ViewPortfolio(),
        Ensure.that(ThePortfolio.positionIn(instrument).quantity, equals(quantity)),
        VerifyPositionInDatabase(instrument, hasFields<PositionRow>({ quantity: String(quantity) })),
    ],

    /** Fetches the portfolio and checks its currency, its positions (`INSTRUMENT:quantity`) and its cash. */
    showsPositionsAndCash: (baseCurrency: CurrencyCode, positions: string[], cash: string): Activity[] => [
        ViewPortfolio(),
        Softly.all(
            Ensure.that(portfolio().base_currency.describedAs('the portfolio currency'), equals(baseCurrency)),
            Ensure.that(ThePortfolio.positions().describedAs('the portfolio positions'), equals(positions)),
            Ensure.that(Amount.of(portfolio().cash_value).describedAs('the portfolio cash'), equals(Amount.of(cash))),
        ),
    ],

    /** Fetches the portfolio and checks its total is the cash plus what is invested. */
    totalIsCashPlusInvested: (): Activity[] => [
        ViewPortfolio(),
        Ensure.that(
            Amount.of(portfolio().total_value),
            equals(Amount.sum(portfolio().cash_value, portfolio().invested_value)),
        ),
    ],

    /** Fetches the portfolio and checks the market value of each position is its quantity times the last price. */
    valuesEachPositionAtItsLastPrice: (quantities: Readonly<Record<string, number>>): Activity[] => [
        ViewPortfolio(),
        Softly.all(
            ...Object.entries(quantities).map(([instrument, quantity]) =>
                Ensure.that(
                    Amount.of(ThePortfolio.positionIn(instrument).market_value).describedAs(`the market value of ${instrument}`),
                    equals(
                        Amount.product(ThePortfolio.positionIn(instrument).instrument.last_price, quantity).describedAs(
                            `${quantity} times the last price of ${instrument}`,
                        ),
                    ),
                ),
            ),
        ),
    ],

    /** Fetches the portfolio and checks its allocation starts with the cash, for that amount. */
    allocationStartsWithCash: (cash: string): Activity[] => [
        ViewPortfolio(),
        Ensure.that(firstAllocationRow(), hasFields({ type: 'CASH' })),
        Ensure.that(Amount.of(firstAllocationRow().value), equals(Amount.of(cash))),
    ],

    /** Fetches the portfolio and checks its positions are the ones in the database. */
    matchesTheDatabase: (): Activity[] => [
        ViewPortfolio(),
        Ensure.that(ThePortfolio.positions(), equals(Rows.ofPositions())),
    ],

    /** Fetches the portfolio and checks it has no positions and no value, in that currency. */
    isEmpty: (baseCurrency: CurrencyCode): Activity[] => [
        ViewPortfolio(),
        Softly.all(
            Ensure.that(portfolio().base_currency.describedAs('the portfolio currency'), equals(baseCurrency)),
            Ensure.that(ThePortfolio.positions().describedAs('the portfolio positions'), equals([])),
            Ensure.that(Amount.of(portfolio().total_value).describedAs('the portfolio total'), equals('0.00')),
        ),
    ],
};

export const ActivitySteps = {
    /** Deposits that amount (the task verifies the call, its status, schema and content). */
    hasDeposited: (amount: string, currency: CurrencyCode): Activity[] => [MakeDeposit.amount(amount).in(currency)],

    /**
     * Fetches the activity and checks it lists as many movements as transactions
     * in the database, with that type as the most recent one.
     */
    listsEveryTransaction: (mostRecentType: TransactionType): Activity[] => [
        ViewActivity(),
        Ensure.that(activity().items.length, equals(Count.ofTransactions())),
        Ensure.that(mostRecent(), hasFields({ type: mostRecentType })),
    ],

    /** Filters the activity by fees and checks it shows only the commission of the last order. */
    showsOnlyTheLastOrderCommission: (): Activity[] => [
        ViewActivity.filteredBy({ type: 'FEE' }),
        Ensure.that(activity().items, containItemsWhereEachItem(hasFields({ type: 'FEE' }))),
        Ensure.that(activity().items.length, equals(1)),
        Ensure.that(mostRecent().order_id, equals(notes().get('lastOrder').id)),
        Ensure.that(Amount.of(mostRecent().amount), equals(Amount.minus('0', notes().get('lastOrder').commission))),
    ],

    /** Filters the activity by a type and checks it shows only that type, as many as in the database. */
    showsOnlyType: (type: 'DEPOSIT' | 'BUY' | 'SELL' | 'FEE'): Activity[] => [
        ViewActivity.filteredBy({ type }),
        Ensure.that(activity().items, containItemsWhereEachItem(hasFields({ type }))),
        Ensure.that(activity().items.length, equals(Count.ofTransactions(type))),
    ],

    /** Filters the activity from that instant and checks the list is empty, with no next page. */
    isEmptyFrom: (from: string): Activity[] => [
        ViewActivity.filteredBy({ from }),
        Ensure.that(activity().items.length, equals(0)),
        Ensure.that(activity(), hasFields({ next_cursor: null })),
    ],

    /** Filters the activity and checks the API rejects the filters with that error code, optionally on a field. */
    isRejectedFor: (filters: ActivityFilters, code: ErrorCode, fieldError?: FieldError): Activity[] => [
        ViewActivity.filteredBy(filters, StatusOfErrorCode[code]),
        fieldError === undefined
            ? ApiRejects.with(code)
            : ApiRejects.with(code).inField(fieldError.field, fieldError.code),
    ],
};

export const SummarySteps = {
    /** Fetches the portfolio and then the home summary, and checks the summary repeats the portfolio totals. */
    matchesThePortfolio: (): Activity[] => [
        ViewPortfolio(),
        RememberPortfolio(),
        ViewSummary(),
        Ensure.that(summary().portfolio_summary, equals(notes().get('portfolioSummary'))),
    ],

    /** Fetches the home summary and checks it shows that many recent transactions. */
    showsRecentTransactions: (count: number): Activity[] => [
        ViewSummary(),
        Ensure.that(summary().recent_transactions.length, equals(count)),
    ],
};
