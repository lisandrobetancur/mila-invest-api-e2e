/**
 * **Read** questions about the API's database. This is the only place in the
 * suite with SQL (plus `src/database`), always with positional parameters
 * (`$1`), never interpolated. Table and column names come from the real
 * schema (`mila-invest-api/drizzle/0000_init.sql`), see
 * `docs/api-notes.md`.
 *
 * They all refer to the **actor's** data: they read its `userId` from the
 * notes, so each scenario asserts only about its own data and the suite runs
 * in parallel without collisions.
 *
 * Each question runs its query on every use. The API's writes are
 * immediate: a 201 response arrives after the commit, there is no need to
 * retry (step 0, point 5).
 */
import {
    type Answerable,
    type AnswersQuestions,
    Question,
    type QuestionAdapter,
    type UsesAbilities,
} from '@serenity-js/core';

import Decimal from 'decimal.js';

import { QueryDatabase } from '../../abilities/QueryDatabase';
import { notes } from '../../notes/SessionNotes';
import { canonical } from '../api/Amount';

// ---------- rows, with the types `pg` returns (NUMERIC and BIGINT as text) ----------

export type UserRow = {
    id: string;
    email: string;
    password_hash: string;
    full_name: string;
    country: string;
    base_currency: string;
    document_type: string;
    document_last4: string;
};

export type OrderRow = {
    id: string;
    instrument_id: string;
    side: string;
    type: string;
    quantity: string;
    status: string;
    executed_price: string | null;
    gross: string;
    commission: string;
    total: string;
    currency: string;
    reject_code: string | null;
};

export type TransactionRow = {
    type: string;
    amount: string;
    currency: string;
    order_id: string | null;
};

export type PositionRow = {
    instrument_id: string;
    quantity: string;
    avg_cost: string;
    currency: string;
};

// ---------- SQL ----------

const Sql = {
    userById: `
        SELECT id, email, password_hash, full_name, country, base_currency, document_type, document_last4
        FROM users WHERE id = $1`,
    usersByEmail: 'SELECT COUNT(*) AS total FROM users WHERE email = $1',
    orderById: `
        SELECT id, instrument_id, side, type, quantity, status, executed_price, gross, commission, total,
               currency, reject_code
        FROM orders WHERE id = $1 AND user_id = $2`,
    userOrders: 'SELECT COUNT(*) AS total FROM orders WHERE user_id = $1',
    userOrdersBySide: 'SELECT COUNT(*) AS total FROM orders WHERE user_id = $1 AND side = $2',
    orderTransactions: `
        SELECT type, amount, currency, order_id
        FROM transactions WHERE order_id = $1 AND user_id = $2 ORDER BY type`,
    userTransactions: 'SELECT COUNT(*) AS total FROM transactions WHERE user_id = $1',
    userTransactionsByType: 'SELECT COUNT(*) AS total FROM transactions WHERE user_id = $1 AND type = $2',
    position: `
        SELECT instrument_id, quantity, avg_cost, currency
        FROM positions WHERE user_id = $1 AND instrument_id = $2`,
    userPositions: `
        SELECT instrument_id, quantity, avg_cost, currency
        FROM positions WHERE user_id = $1 ORDER BY instrument_id`,
    balance: 'SELECT available FROM accounts WHERE user_id = $1 AND currency = $2',
    activeSessions: 'SELECT COUNT(*) AS total FROM refresh_tokens WHERE user_id = $1 AND revoked_at IS NULL',
} as const;

// ---------- helpers ----------

type Actor = AnswersQuestions & UsesAbilities;

const actorUserId = (actor: Actor): Promise<string> => actor.answer(notes().get('userId'));

const query = <T extends Record<string, unknown>>(
    actor: Actor,
    sql: string,
    params: readonly unknown[],
): Promise<T[]> => QueryDatabase.as(actor).rows<T>('mila', sql, params);

/** A missing row would later fail as "Cannot read properties of undefined": better to say so here. */
const theOnly = <T>(rows: T[], what: string): T => {
    const [row] = rows;
    if (row === undefined) throw new Error(`No row in the database: ${what}`);
    return row;
};

/** `COUNT(*)` arrives as text (`bigint`): it is converted here, not in the SQL. */
const count = async (actor: Actor, sql: string, params: readonly unknown[]): Promise<number> =>
    Number((await query<{ total: string }>(actor, sql, params))[0]?.total ?? 0);

// ---------- questions ----------

// Each lookup returns the rows as they are; `Row` requires one and `OptionalRow` allows none.

const userRows = async (actor: Actor): Promise<{ rows: UserRow[]; what: string }> => {
    const id = await actorUserId(actor);
    return { rows: await query<UserRow>(actor, Sql.userById, [id]), what: `users.id = ${id}` };
};

const lastOrderRows = async (actor: Actor): Promise<{ rows: OrderRow[]; what: string }> => {
    const order = await actor.answer(notes().get('lastOrder'));
    return {
        rows: await query<OrderRow>(actor, Sql.orderById, [order.id, await actorUserId(actor)]),
        what: `orders.id = ${order.id}`,
    };
};

const positionRows = async (
    actor: Actor,
    instrument: Answerable<string>,
): Promise<{ rows: PositionRow[]; what: string }> => {
    const id = await actor.answer(instrument);
    return {
        rows: await query<PositionRow>(actor, Sql.position, [await actorUserId(actor), id]),
        what: `positions of ${id}`,
    };
};

/**
 * A row that **must exist**, to read a field from it
 * (`Row.ofUser().email`). If it is missing, it says so with a clear error.
 */
export const Row = {
    /** The row of the actor's user in `users`. */
    ofUser: (): QuestionAdapter<UserRow> =>
        Question.about('the row of #actor in users', async (actor) => {
            const { rows, what } = await userRows(actor);
            return theOnly(rows, what);
        }),

    /** The row of the last order the API accepted from the actor. */
    ofLastOrder: (): QuestionAdapter<OrderRow> =>
        Question.about('the row of the last order in orders', async (actor) => {
            const { rows, what } = await lastOrderRows(actor);
            return theOnly(rows, what);
        }),

    /** The actor's position in an instrument. */
    ofPositionIn: (instrument: Answerable<string>): QuestionAdapter<PositionRow> =>
        Question.about('the row of the position in positions', async (actor) => {
            const { rows, what } = await positionRows(actor, instrument);
            return theOnly(rows, what);
        }),
};

/**
 * The same row, or `null` if it is missing. It doesn't fail: it is what the
 * `Verify…InDatabase` tasks use, asserting with `isPresent()` and their `expectedRecord`.
 */
export const OptionalRow = {
    ofUser: (): QuestionAdapter<UserRow | null> =>
        Question.about<UserRow | null>('the user of #actor in the database', async (actor) =>
            (await userRows(actor)).rows[0] ?? null,
        ),

    ofLastOrder: (): QuestionAdapter<OrderRow | null> =>
        Question.about<OrderRow | null>('the last order of #actor in the database', async (actor) =>
            (await lastOrderRows(actor)).rows[0] ?? null,
        ),

    ofPositionIn: (instrument: Answerable<string>): QuestionAdapter<PositionRow | null> =>
        Question.about<PositionRow | null>('the position of #actor in the database', async (actor) =>
            (await positionRows(actor, instrument)).rows[0] ?? null,
        ),
};

export const Rows = {
    /** The transactions of the last order (`BUY`/`SELL` and `FEE`), sorted by type. */
    ofLastOrderTransactions: (): QuestionAdapter<TransactionRow[]> =>
        Question.about('the transactions of the last order in transactions', async (actor) => {
            const order = await actor.answer(notes().get('lastOrder'));
            return query<TransactionRow>(actor, Sql.orderTransactions, [order.id, await actorUserId(actor)]);
        }),

    /** The types of the last order's transactions (`['BUY', 'FEE']`). */
    lastOrderTransactionTypes: (): QuestionAdapter<string[]> =>
        Question.about('the transaction types of the last order in transactions', async (actor) =>
            (await actor.answer(Rows.ofLastOrderTransactions())).map((row) => row.type),
        ),

    /** The actor's positions as `INSTRUMENT:quantity`, by instrument. */
    ofPositions: (): QuestionAdapter<string[]> =>
        Question.about('the positions of #actor in positions', async (actor) =>
            (await query<PositionRow>(actor, Sql.userPositions, [await actorUserId(actor)])).map(
                (row) => `${row.instrument_id}:${row.quantity}`,
            ),
        ),
};

export const Count = {
    /** The actor's orders; with `side`, only buys (`BUY`) or sells (`SELL`). */
    ofOrders: (side?: 'BUY' | 'SELL'): QuestionAdapter<number> =>
        Question.about(`the number of${side ? ` ${side}` : ''} orders of #actor in the database`, async (actor) => {
            const id = await actorUserId(actor);
            return side === undefined
                ? count(actor, Sql.userOrders, [id])
                : count(actor, Sql.userOrdersBySide, [id, side]);
        }),

    ofTransactions: (type?: 'DEPOSIT' | 'BUY' | 'SELL' | 'FEE'): QuestionAdapter<number> =>
        Question.about(`the number of${type ? ` ${type}` : ''} transactions of #actor in the database`, async (actor) => {
            const id = await actorUserId(actor);
            return type === undefined
                ? count(actor, Sql.userTransactions, [id])
                : count(actor, Sql.userTransactionsByType, [id, type]);
        }),

    ofUsersWithEmail: (email: Answerable<string>): QuestionAdapter<number> =>
        Question.about('the number of users with that email in the database', async (actor) =>
            count(actor, Sql.usersByEmail, [(await actor.answer(email)).toLowerCase()]),
        ),

    /** The actor's unrevoked refresh tokens: its live sessions. */
    ofActiveSessions: (): QuestionAdapter<number> =>
        Question.about('the number of active sessions of #actor in the database', async (actor) =>
            count(actor, Sql.activeSessions, [await actorUserId(actor)]),
        ),
};

export const Exists = {
    positionIn: (instrument: Answerable<string>): QuestionAdapter<boolean> =>
        Question.about('whether the position exists in the database', async (actor) => {
            const rows = await query(actor, Sql.position, [await actorUserId(actor), await actor.answer(instrument)]);
            return rows.length > 0;
        }),
};

export const Balance = {
    /** What the last order moved in the actor's balance: the signed sum of its transactions. */
    movedByLastOrder: (): QuestionAdapter<string> =>
        Question.about('what the last order moved according to transactions', async (actor) => {
            const rows = await actor.answer(Rows.ofLastOrderTransactions());
            return canonical(rows.reduce((total, row) => total.plus(row.amount), new Decimal(0)));
        }),

    /** The actor's available balance in a currency, per `accounts.available`, in canonical form. */
    inDatabase: (currency: string): QuestionAdapter<string> =>
        Question.about(`the available balance in ${currency} according to the database`, async (actor) => {
            const id = await actorUserId(actor);
            const row = theOnly(await query<{ available: string }>(actor, Sql.balance, [id, currency]), `accounts ${currency} of ${id}`);
            return canonical(row.available);
        }),
};
