import type { z } from 'zod';

import { Esquemas } from '../../screenplay/contract/contract.generated';

/** `GET /portfolio`: totales, posiciones, distribución y tasas de cambio usadas. */
export const PortfolioSchema = Esquemas.getPortfolio;
export type Portfolio = z.infer<typeof PortfolioSchema>;

export const PositionSchema = PortfolioSchema.shape.positions.element;
export type Position = z.infer<typeof PositionSchema>;

/** `GET /dashboard/summary`: el resumen del inicio. */
export const DashboardSummarySchema = Esquemas.getDashboardSummary;
export type DashboardSummary = z.infer<typeof DashboardSummarySchema>;

/** Los totales del portafolio, tal como los repite el dashboard en `portfolio_summary`. */
export const PortfolioSummarySchema = DashboardSummarySchema.shape.portfolio_summary;
export type PortfolioSummary = z.infer<typeof PortfolioSummarySchema>;

/** `GET /transactions`: una página de movimientos y el cursor de la siguiente. */
export const TransactionListSchema = Esquemas.getTransactions;
export type TransactionList = z.infer<typeof TransactionListSchema>;

export const TransactionSchema = TransactionListSchema.shape.items.element;
export type Transaction = z.infer<typeof TransactionSchema>;
