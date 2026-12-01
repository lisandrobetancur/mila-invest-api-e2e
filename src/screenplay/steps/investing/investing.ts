import { contain, Ensure, equals, isFalse } from '@serenity-js/assertions';
import { type Activity } from '@serenity-js/core';

import { LedgerCheckSchema, OrderPreviewSchema, OrderSchema } from '../../../api/schemas';
import type { ErrorCode } from '../../contract/contract.generated';
import type { FieldError } from '../shared';
import {
    Amount,
    Balance,
    Count,
    Exists,
    notes,
    type OrderRow,
    type PositionRow,
    Row,
    Rows,
    StatusOfErrorCode,
    TheResponseBody,
} from '../../questions';
import { hasFields, Softly } from '../../support';
import {
    ApiRejects,
    BuyInstrument,
    PreviewOrder,
    RememberOrder,
    SellInstrument,
    VerifyLedger,
    VerifyOrderInDatabase,
    VerifyPositionInDatabase,
    ViewBalances,
} from '../../tasks';

const order = () => TheResponseBody.was(OrderSchema);
const preview = () => TheResponseBody.was(OrderPreviewSchema);
/** `executed_price` is null on a rejected order: `Amount` fails there, which is what we want. */
const executedPrice = () => order().as((placed) => placed.executed_price ?? 'no price');


/** The amounts a preview or an order must have, exactly, when the price is frozen. */
export interface ExactAmounts {
    readonly price: string;
    readonly gross: string;
    readonly commission: string;
    readonly total: string;
}

const rejection = (code: ErrorCode, fieldError?: FieldError) =>
    fieldError === undefined ? ApiRejects.with(code) : ApiRejects.with(code).inField(fieldError.field, fieldError.code);

export const BuySteps = {
    /**
     * Buys at market and checks the order was filled: the call (status, schema
     * and requested content, verified by the task) and that the total is the
     * gross plus the commission. Remembers the order for the next steps.
     */
    isFilled: (instrument: string, quantity: number): Activity[] => [
        BuyInstrument.withId(instrument).quantity(quantity),
        RememberOrder(),
        Softly.all(
            Ensure.that(order().status.describedAs('the order status'), equals('FILLED')),
            Ensure.that(order().side.describedAs('the order side'), equals('BUY')),
            Ensure.that(
                Amount.of(order().total).describedAs('the order total'),
                equals(Amount.sum(order().gross, order().commission).describedAs('the gross plus the commission')),
            ),
        ),
    ],

    /** Buys at market and checks the order was filled exactly at that price and for that total. */
    isFilledExactly: (instrument: string, quantity: number, expected: Pick<ExactAmounts, 'price' | 'total'>): Activity[] => [
        BuyInstrument.withId(instrument).quantity(quantity),
        RememberOrder(),
        Softly.all(
            Ensure.that(order().status.describedAs('the order status'), equals('FILLED')),
            Ensure.that(Amount.of(executedPrice()).describedAs('the executed price'), equals(Amount.of(expected.price))),
            Ensure.that(Amount.of(order().total).describedAs('the order total'), equals(Amount.of(expected.total))),
        ),
    ],

    /** Tries to buy and checks the API rejects it with that error code (and status), optionally on a field. */
    isRejected: (instrument: string, quantity: number, code: ErrorCode, fieldError?: FieldError): Activity[] => [
        BuyInstrument.withId(instrument).quantity(quantity, StatusOfErrorCode[code]),
        rejection(code, fieldError),
    ],
};

export const SellSteps = {
    /**
     * Sells at market and checks the order was filled: the call (verified by the
     * task) and that the total is the gross minus the commission. Remembers the
     * order for the next steps.
     */
    isFilled: (instrument: string, quantity: number): Activity[] => [
        SellInstrument.withId(instrument).quantity(quantity),
        RememberOrder(),
        Softly.all(
            Ensure.that(order().status.describedAs('the order status'), equals('FILLED')),
            Ensure.that(order().side.describedAs('the order side'), equals('SELL')),
            Ensure.that(
                Amount.of(order().total).describedAs('the order total'),
                equals(Amount.minus(order().gross, order().commission).describedAs('the gross minus the commission')),
            ),
        ),
    ],

    /** Tries to sell and checks the API rejects it with that error code (and status), optionally on a field. */
    isRejected: (instrument: string, quantity: number, code: ErrorCode, fieldError?: FieldError): Activity[] => [
        SellInstrument.withId(instrument).quantity(quantity, StatusOfErrorCode[code]),
        rejection(code, fieldError),
    ],
};

export const PreviewSteps = {
    /**
     * Previews a buy and checks the amounts: the gross is the estimated price
     * times the quantity, the commission is that one, the total is the gross plus
     * the commission and what would be left is the balance minus the total.
     */
    isCalculated: (
        instrument: string,
        quantity: number,
        expected: { readonly currency: string; readonly commission: string; readonly balanceBefore: string },
    ): Activity[] => [
        PreviewOrder.buying(instrument).quantity(quantity),
        Softly.all(
            Ensure.that(preview().currency.describedAs('the preview currency'), equals(expected.currency)),
            Ensure.that(
                Amount.of(preview().gross).describedAs('the preview gross'),
                equals(Amount.product(preview().estimated_price, quantity).describedAs(`the estimated price times ${quantity}`)),
            ),
            Ensure.that(Amount.of(preview().commission).describedAs('the preview commission'), equals(Amount.of(expected.commission))),
            Ensure.that(
                Amount.of(preview().total).describedAs('the preview total'),
                equals(Amount.sum(preview().gross, preview().commission).describedAs('the gross plus the commission')),
            ),
            Ensure.that(
                Amount.of(preview().available_after).describedAs('what would be left available'),
                equals(Amount.minus(expected.balanceBefore, preview().total).describedAs('the balance minus the total')),
            ),
            Ensure.that(preview().warnings.describedAs('the preview warnings'), contain('PRICE_MAY_CHANGE')),
        ),
    ],

    /** Previews a buy and checks each amount, exactly, cent by cent (for a frozen price). */
    hasExactAmounts: (
        instrument: string,
        quantity: number,
        expected: ExactAmounts & { readonly availableAfter: string },
    ): Activity[] => [
        PreviewOrder.buying(instrument).quantity(quantity),
        Softly.all(
            Ensure.that(Amount.of(preview().estimated_price).describedAs('the estimated price'), equals(Amount.of(expected.price))),
            Ensure.that(Amount.of(preview().gross).describedAs('the preview gross'), equals(Amount.of(expected.gross))),
            Ensure.that(Amount.of(preview().commission).describedAs('the preview commission'), equals(Amount.of(expected.commission))),
            Ensure.that(Amount.of(preview().total).describedAs('the preview total'), equals(Amount.of(expected.total))),
            Ensure.that(
                Amount.of(preview().available_after).describedAs('what would be left available'),
                equals(Amount.of(expected.availableAfter)),
            ),
        ),
    ],

    /** Tries to preview a buy and checks the API rejects it with that error code (and status), optionally on a field. */
    isRejected: (instrument: string, quantity: number, code: ErrorCode, fieldError?: FieldError): Activity[] => [
        PreviewOrder.buying(instrument).quantity(quantity, StatusOfErrorCode[code]),
        rejection(code, fieldError),
    ],
};

export const OrderSteps = {
    /** The last order is in the database, filled, with that quantity and the total the API answered. */
    isRecordedInDatabase: (quantity: number): Activity[] => [
        Ensure.that(Count.ofOrders(), equals(1)),
        VerifyOrderInDatabase(hasFields<OrderRow>({ status: 'FILLED', quantity: String(quantity) })),
        Ensure.that(Amount.of(Row.ofLastOrder().total), equals(Amount.of(notes().get('lastOrder').total))),
    ],

    /** The last order generated a transaction for the gross and another for the commission, adding up to its total. */
    hasTransactionsThatAddUp: (): Activity[] => [
        Ensure.that(Rows.lastOrderTransactionTypes(), equals(['BUY', 'FEE'])),
        Ensure.that(Balance.movedByLastOrder(), equals(Amount.minus('0', notes().get('lastOrder').total))),
    ],

    /** No order was created in the database. */
    noneWasCreated: (): Activity[] => [Ensure.that(Count.ofOrders(), equals(0))],

    /** No sell order was created in the database. */
    noSaleWasCreated: (): Activity[] => [Ensure.that(Count.ofOrders('SELL'), equals(0))],

    /** Checks the double-entry ledger is still balanced. */
    leftTheLedgerBalanced: (): Activity[] => [
        VerifyLedger(),
        Ensure.that(TheResponseBody.was(LedgerCheckSchema), hasFields({ balanced: true })),
    ],
};

export const PositionSteps = {
    /** The position in that instrument is in the database with that quantity. */
    isInDatabase: (instrument: string, quantity: number): Activity[] => [
        VerifyPositionInDatabase(instrument, hasFields<PositionRow>({ quantity: String(quantity) })),
    ],

    /** There is no position in that instrument in the database any more. */
    isClosed: (instrument: string): Activity[] => [
        Ensure.that(Exists.positionIn(instrument), isFalse()),
    ],
};

export const BalanceSteps = {
    /** Fetches the balances and checks they dropped by the last order's total, in the API and in the database. */
    droppedByLastOrderTotal: (initial: string, currency: string): Activity[] => [
        ViewBalances(),
        Ensure.that(Amount.availableIn(currency), equals(Amount.minus(initial, notes().get('lastOrder').total))),
        Ensure.that(Balance.inDatabase(currency), equals(Amount.minus(initial, notes().get('lastOrder').total))),
    ],

    /**
     * The net of the last sale (its total) is the balance in the database, with
     * a sell transaction and a fee transaction.
     */
    creditedTheLastSaleNet: (currency: string): Activity[] => [
        Ensure.that(Balance.inDatabase(currency), equals(Amount.of(notes().get('lastOrder').total))),
        Ensure.that(Rows.lastOrderTransactionTypes(), equals(['FEE', 'SELL'])),
    ],

    /** The balance in the database is exactly that amount. */
    isInDatabase: (amount: string, currency: string): Activity[] => [
        Ensure.that(Balance.inDatabase(currency), equals(Amount.of(amount))),
    ],
};
