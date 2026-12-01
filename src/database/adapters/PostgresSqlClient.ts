import pg from 'pg';

import type { DbRow, SqlClient } from '../SqlClient';

/**
 * PostgreSQL adapter over a `pg` pool.
 *
 * The session is **read-only** (`default_transaction_read_only`): the suite
 * verifies data, never writes it. Everything that changes state goes through the API.
 *
 * `pg` returns `NUMERIC` and `BIGINT` as text: amounts arrive exact
 * (`"8000000.0000"`) and the questions compare them with `Decimal`.
 */
export class PostgresSqlClient implements SqlClient {
    readonly name: string;
    private readonly pool: pg.Pool;

    constructor(connectionString: string, applicationName: string) {
        const url = new URL(connectionString);
        this.name = `${url.hostname}:${url.port || '5432'}${url.pathname}`;
        this.pool = new pg.Pool({
            connectionString,
            max: 2,
            application_name: applicationName,
            options: '-c default_transaction_read_only=on',
        });
    }

    async query<T extends DbRow = DbRow>(sql: string, params: readonly unknown[] = []): Promise<T[]> {
        try {
            const result = await this.pool.query<T>(sql, [...params]);
            return result.rows;
        } catch (error) {
            throw new Error(
                `Query to ${this.name} failed: ${error instanceof Error ? error.message : String(error)}\n` +
                    `SQL: ${sql.trim().replace(/\s+/g, ' ')}\nParams: ${JSON.stringify(params)}`,
                { cause: error },
            );
        }
    }

    async close(): Promise<void> {
        await this.pool.end();
    }
}
