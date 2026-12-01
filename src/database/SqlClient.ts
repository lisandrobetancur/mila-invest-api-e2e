/**
 * Contract for the database adapters.
 *
 * Queries use positional parameters `$1, $2…` and never interpolate values.
 * An adapter for another engine translates the placeholders to its driver's
 * syntax; switching engines means writing another adapter and naming it in
 * `database/index.ts`.
 */
export type DbRow = Record<string, unknown>;

export interface SqlClient {
    /** Human-readable name of the database, for error messages. */
    readonly name: string;
    query<T extends DbRow = DbRow>(sql: string, params?: readonly unknown[]): Promise<T[]>;
    close(): Promise<void>;
}
