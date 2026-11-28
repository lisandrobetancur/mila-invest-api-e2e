import type { z } from 'zod';

import { Esquemas } from '../../screenplay/contract/contract.generated';

/** `POST /orders`: la orden tal como quedó (ejecutada o rechazada). */
export const OrderSchema = Esquemas.postOrders;
export type Order = z.infer<typeof OrderSchema>;

/** `GET /orders/{id}`. */
export const OrderDetailSchema = Esquemas.getOrdersById;
export type OrderDetail = z.infer<typeof OrderDetailSchema>;

/** `GET /orders`: una página de órdenes y el cursor de la siguiente. */
export const OrderListSchema = Esquemas.getOrders;
export type OrderList = z.infer<typeof OrderListSchema>;

/** `POST /orders/preview`: los montos estimados, sin crear la orden. */
export const OrderPreviewSchema = Esquemas.postOrdersPreview;
export type OrderPreview = z.infer<typeof OrderPreviewSchema>;
