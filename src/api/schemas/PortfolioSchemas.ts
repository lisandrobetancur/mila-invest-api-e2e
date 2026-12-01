import type { z } from 'zod';

import { PortfolioResponses } from '../../screenplay/contract/portfolio.generated';

/** `GET /portfolio`: totals, positions, allocation and the exchange rates used. */
export const PortfolioSchema = PortfolioResponses.getPortfolio;
export type Portfolio = z.infer<typeof PortfolioSchema>;

export const PositionSchema = PortfolioSchema.shape.positions.element;
export type Position = z.infer<typeof PositionSchema>;

/** `GET /dashboard/summary`: the home summary. */
export const DashboardSummarySchema = PortfolioResponses.getDashboardSummary;
export type DashboardSummary = z.infer<typeof DashboardSummarySchema>;

/** The portfolio totals, as the dashboard repeats them in `portfolio_summary`. */
export const PortfolioSummarySchema = DashboardSummarySchema.shape.portfolio_summary;
export type PortfolioSummary = z.infer<typeof PortfolioSummarySchema>;

/** `GET /transactions`: a page of transactions and the cursor of the next one. */
export const TransactionListSchema = PortfolioResponses.getTransactions;
export type TransactionList = z.infer<typeof TransactionListSchema>;

export const TransactionSchema = TransactionListSchema.shape.items.element;
export type Transaction = z.infer<typeof TransactionSchema>;
