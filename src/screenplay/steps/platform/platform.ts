import { Ensure, equals } from '@serenity-js/assertions';
import { type Activity, type QuestionAdapter } from '@serenity-js/core';

import { ApiErrorSchema, HealthSchema, LedgerCheckSchema, OrderDetailSchema, UserProfileSchema } from '../../../api/schemas';
import {
    Amount,
    Balance,
    Count,
    notes,
    Row,
    Rows,
    StatusOfErrorCode,
    TheApiError,
    ThePortfolio,
    TheResponseBody,
    TheResponseStatus,
} from '../../questions';
import { hasFields, Softly } from '../../support';
import {
    ApiRejects,
    BuyInstrument,
    CheckHealth,
    DemoAccount,
    MakeDeposit,
    RememberOrder,
    RememberProfile,
    RememberTokens,
    RequestUnknownRoute,
    ResetData,
    SellInstrument,
    SendMalformedBody,
    SignIn,
    VerifyLedger,
    ViewBalances,
    ViewOrder,
    ViewPortfolio,
    ViewProfile,
} from '../../tasks';

const orderDetail = () => TheResponseBody.was(OrderDetailSchema);

/**
 * The id of the actor's last order, to hand it to another actor:
 * `await actorCalled('Licho').answer(lastOrderId())`.
 */
export const lastOrderId = (): QuestionAdapter<string> => notes().get('lastOrder').id;

export const HealthSteps = {
    /** Checks the health of the API and that it and its database are fine. */
    isOk: (): Activity[] => [
        CheckHealth(),
        Ensure.that(TheResponseBody.was(HealthSchema), hasFields({ status: 'ok', db: 'ok' })),
    ],
};

export const IsolationSteps = {
    /** Buys an instrument, only as context: the task verifies its call. Remembers the order. */
    bought: (instrument: string, quantity: number): Activity[] => [
        BuyInstrument.withId(instrument).quantity(quantity),
        RememberOrder(),
    ],

    /** Fetches their last order and checks it is theirs. */
    canSeeTheirLastOrder: (): Activity[] => [
        ViewOrder.last(),
        Ensure.that(orderDetail().id, equals(notes().get('lastOrder').id)),
    ],

    /** Asks for an order of another user and checks the API answers as if it did not exist. */
    orderOfAnotherUserIsHidden: (orderId: string): Activity[] => [
        ViewOrder.withId(orderId, StatusOfErrorCode.ORDER_NOT_FOUND),
        ApiRejects.with('ORDER_NOT_FOUND'),
    ],
};

export const ErrorSteps = {
    /** Asks for an unknown route and checks the 404 is a `Problem` with its type and status. */
    unknownRouteIsRejected: (): Activity[] => [
        RequestUnknownRoute(),
        ApiRejects.with('NOT_FOUND'),
        Ensure.that(TheResponseBody.was(ApiErrorSchema), hasFields({ type: 'about:blank', status: 404 })),
    ],

    /** Asks for a protected endpoint without a session and checks the 401 carries the same status in its body. */
    protectedEndpointWithoutTokenIsRejected: (): Activity[] => [
        ViewPortfolio(StatusOfErrorCode.AUTH_TOKEN_INVALID),
        ApiRejects.with('AUTH_TOKEN_INVALID'),
        Ensure.that(TheResponseBody.was(ApiErrorSchema).status, equals(TheResponseStatus.was())),
    ],

    /** Sends a body that is not JSON and checks it is the only validation error. */
    malformedBodyIsRejected: (): Activity[] => [
        SendMalformedBody(),
        ApiRejects.with('VALIDATION_ERROR').inField('body', 'INVALID_FORMAT'),
        Ensure.that(TheApiError.fieldErrors(), equals(['body:INVALID_FORMAT'])),
    ],
};

export const ConsistencySteps = {
    /** Deposits, sells and buys, as context: each task verifies its call. Remembers the last order (the buy). */
    operated: (deposit: string, currency: string): Activity[] => [
        MakeDeposit.amount(deposit).in(currency),
        SellInstrument.withId('ISA-CO').quantity(2),
        BuyInstrument.withId('ECOPETROL-CO').quantity(4),
        RememberOrder(),
    ],

    /** Fetches the balances and checks each currency matches the database. */
    balancesMatchDatabase: (...currencies: string[]): Activity[] => [
        ViewBalances(),
        ...currencies.map((currency) => Ensure.that(Amount.availableIn(currency), equals(Balance.inDatabase(currency)))),
    ],

    /** Fetches their last order and checks it matches its row in the database. */
    lastOrderMatchesDatabase: (): Activity[] => [
        ViewOrder.last(),
        Softly.all(
            Ensure.that(orderDetail().status.describedAs('the order status'), equals(Row.ofLastOrder().status)),
            Ensure.that(
                orderDetail().instrument_id.describedAs('the order instrument'),
                equals(Row.ofLastOrder().instrument_id),
            ),
            Ensure.that(
                Amount.of(orderDetail().total).describedAs('the order total'),
                equals(Amount.of(Row.ofLastOrder().total)),
            ),
            Ensure.that(
                Amount.of(orderDetail().commission).describedAs('the order commission'),
                equals(Amount.of(Row.ofLastOrder().commission)),
            ),
        ),
    ],

    /** Fetches the portfolio and checks its positions are the expected ones and the database's. */
    positionsMatchDatabase: (expected: string[]): Activity[] => [
        ViewPortfolio(),
        Ensure.that(ThePortfolio.positions(), equals(expected)),
        Ensure.that(ThePortfolio.positions(), equals(Rows.ofPositions())),
    ],
};

export const LedgerSteps = {
    /** Checks the double-entry ledger of the whole database balances, with no mismatched accounts. */
    isBalanced: (): Activity[] => [
        VerifyLedger(),
        Ensure.that(TheResponseBody.was(LedgerCheckSchema), hasFields({ balanced: true, mismatched_accounts: [] })),
    ],
};

export const ResetSteps = {
    /** Resets the API data and checks the actor's user no longer exists. */
    removesTheirUser: (): Activity[] => [
        ResetData(),
        Ensure.that(Count.ofUsersWithEmail(notes().get('email')), equals(0)),
    ],

    /** Signs in with the demo account and checks it is there again, with its seeded positions. */
    demoAccountIsSeeded: (): Activity[] => [
        SignIn.withDemoAccount(),
        RememberTokens(),
        ViewProfile(),
        RememberProfile(),
        Ensure.that(TheResponseBody.was(UserProfileSchema), hasFields({ email: DemoAccount.email })),
        Ensure.that(Rows.ofPositions(), equals([...DemoAccount.positions])),
    ],
};
