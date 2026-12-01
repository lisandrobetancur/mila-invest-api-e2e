import { type Answerable, Task, the } from '@serenity-js/core';

import { Paths } from '../../../api/paths';
import { type Order, OrderDetailSchema, OrderListSchema, OrderPreviewSchema, OrderSchema } from '../../../api/schemas';
import { Http } from '../../interactions/Http';
import { notes } from '../../notes/SessionNotes';
import { type ExpectedResponse, hasFields, HttpStatus } from '../../support';
import { ifHappyPath, verifyResponse } from '../common';

type Side = 'BUY' | 'SELL';

const orderBody = (instrument: string, side: Side, quantity: number) => ({
    instrument_id: instrument,
    side,
    type: 'MARKET' as const,
    quantity,
});

/**
 * An order's default: 201 and a response that reflects what was requested. The
 * `status` is not included: a 201 can also be a rejected order.
 */
const requestedOrder = (expectedStatus: number, instrument: string, side: Side, quantity: number) =>
    ifHappyPath(
        expectedStatus,
        HttpStatus.Created,
        hasFields<Order>({ instrument_id: instrument, side, type: 'MARKET', quantity }),
    );

/** Sends the order. The accepted order is saved by `RememberOrder`. */
const placeOrder = (
    description: Answerable<string>,
    instrument: string,
    side: Side,
    quantity: number,
    expectedStatus: number,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        description,
        Http.post(Paths.orders, orderBody(instrument, side, quantity), {
            auth: true,
            idempotencyKey: true,
            schema: OrderSchema,
            successStatus: HttpStatus.Created,
        }),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

export const BuyInstrument = {
    withId: (instrument: string) => ({
        quantity: (
            quantity: number,
            expectedStatus: number = HttpStatus.Created,
            expectedResponse: ExpectedResponse | undefined = requestedOrder(expectedStatus, instrument, 'BUY', quantity),
        ): Task =>
            placeOrder(
                the`#actor buys ${quantity} of ${instrument} at market`,
                instrument,
                'BUY',
                quantity,
                expectedStatus,
                expectedResponse,
            ),
    }),
};

export const SellInstrument = {
    withId: (instrument: string) => ({
        quantity: (
            quantity: number,
            expectedStatus: number = HttpStatus.Created,
            expectedResponse: ExpectedResponse | undefined = requestedOrder(expectedStatus, instrument, 'SELL', quantity),
        ): Task =>
            placeOrder(
                the`#actor sells ${quantity} of ${instrument} at market`,
                instrument,
                'SELL',
                quantity,
                expectedStatus,
                expectedResponse,
            ),
    }),
};

const preview = (
    instrument: string,
    side: Side,
    quantity: number,
    expectedStatus: number,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        the`#actor previews ${side === 'BUY' ? 'buying' : 'selling'} ${quantity} of ${instrument}`,
        Http.post(Paths.ordersPreview, orderBody(instrument, side, quantity), {
            auth: true,
            schema: OrderPreviewSchema,
            successStatus: HttpStatus.OK,
        }),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

export const PreviewOrder = {
    buying: (instrument: string) => ({
        quantity: (quantity: number, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            preview(instrument, 'BUY', quantity, expectedStatus, expectedResponse),
    }),
    selling: (instrument: string) => ({
        quantity: (quantity: number, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            preview(instrument, 'SELL', quantity, expectedStatus, expectedResponse),
    }),
};

export const ViewOrder = {
    /** `GET /orders/{id}` of the last order saved by `RememberOrder`. */
    last: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor consults their last order`,
            Http.get(Paths.orderById, {
                pathParams: { id: notes().get('lastOrder').id },
                auth: true,
                schema: OrderDetailSchema,
                successStatus: HttpStatus.OK,
            }),
            ...verifyResponse(expectedStatus, expectedResponse),
        ),
    withId: (id: string, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor consults the order ${id}`,
            Http.get(Paths.orderById, {
                pathParams: { id },
                auth: true,
                schema: OrderDetailSchema,
                successStatus: HttpStatus.OK,
            }),
            ...verifyResponse(expectedStatus, expectedResponse),
        ),
};

export const ViewOrders = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults their orders`,
        Http.get(Paths.orders, {
            auth: true,
            schema: OrderListSchema,
            successStatus: HttpStatus.OK,
        }),
        ...verifyResponse(expectedStatus, expectedResponse),
    );
