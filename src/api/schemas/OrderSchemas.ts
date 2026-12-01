import type { z } from 'zod';

import { Schemas } from '../../screenplay/contract/contract.generated';

/** `POST /orders`: the order as it ended up (filled or rejected). */
export const OrderSchema = Schemas.postOrders;
export type Order = z.infer<typeof OrderSchema>;

/** `GET /orders/{id}`. */
export const OrderDetailSchema = Schemas.getOrdersById;
export type OrderDetail = z.infer<typeof OrderDetailSchema>;

/** `GET /orders`: a page of orders and the cursor of the next one. */
export const OrderListSchema = Schemas.getOrders;
export type OrderList = z.infer<typeof OrderListSchema>;

/** `POST /orders/preview`: the estimated amounts, without creating the order. */
export const OrderPreviewSchema = Schemas.postOrdersPreview;
export type OrderPreview = z.infer<typeof OrderPreviewSchema>;
