import type { z } from 'zod';

import { OrderResponses } from '../../screenplay/contract/order.generated';

/** `POST /orders`: the order as it ended up (filled or rejected). */
export const OrderSchema = OrderResponses.postOrders;
export type Order = z.infer<typeof OrderSchema>;

/** `GET /orders/{id}`. */
export const OrderDetailSchema = OrderResponses.getOrdersById;
export type OrderDetail = z.infer<typeof OrderDetailSchema>;

/** `GET /orders`: a page of orders and the cursor of the next one. */
export const OrderListSchema = OrderResponses.getOrders;
export type OrderList = z.infer<typeof OrderListSchema>;

/** `POST /orders/preview`: the estimated amounts, without creating the order. */
export const OrderPreviewSchema = OrderResponses.postOrdersPreview;
export type OrderPreview = z.infer<typeof OrderPreviewSchema>;
