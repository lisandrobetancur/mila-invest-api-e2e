import { Ability } from '@serenity-js/core';

import type { Databases, DbRow } from '../../database';

/**
 * Lets the actor **read** the API's databases. The clients are opened once
 * per worker (`databases` fixture) and closed in its teardown.
 *
 * Only the `questions/db` questions use it: it's the only place with SQL.
 */
export class QueryDatabase extends Ability {
    static using(databases: Databases): QueryDatabase {
        return new QueryDatabase(databases);
    }

    constructor(private readonly databases: Databases) {
        super();
    }

    rows<T extends DbRow = DbRow>(database: keyof Databases, sql: string, params: readonly unknown[] = []): Promise<T[]> {
        return this.databases[database].query<T>(sql, params);
    }
}
