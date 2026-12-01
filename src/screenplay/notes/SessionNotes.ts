import { notes as serenityNotes } from '@serenity-js/core';

import type { Deposit, Order, PortfolioSummary } from '../../api/schemas';
import type { Secret } from './Secret';

/**
 * What a scenario carries from one step to the next. Tasks write here and
 * don't return values; each actor has its own notepad.
 */
export interface SessionNotes {
    /** The scenario's user: the scenario itself creates it, it is never shared. */
    userId: string;
    email: string;
    password: Secret;

    accessToken: Secret;
    refreshToken: Secret;
    /** The refresh token before the last refresh, to prove it no longer works. */
    previousRefreshToken: Secret;

    /** The last order the API accepted (201), as it returned it. */
    lastOrder: Order;
    /** The last deposit the API accepted (201). */
    lastDeposit: Deposit;
    /** The totals of the last successful `GET /portfolio`. */
    portfolioSummary: PortfolioSummary;
    /** The `next_cursor` of the last listed page. */
    nextCursor: string | null;
}

export const notes = () => serenityNotes<SessionNotes>();
