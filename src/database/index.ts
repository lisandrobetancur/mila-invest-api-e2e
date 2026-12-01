import { env } from '../config/env';
import { PostgresSqlClient } from './adapters/PostgresSqlClient';
import type { SqlClient } from './SqlClient';

export type { DbRow, SqlClient } from './SqlClient';

/**
 * The databases the suite reads, one client per database. The `databases`
 * worker fixture opens them once per worker and closes them in its teardown.
 */
export type Databases = {
    /** The `mila-invest-api` database. */
    mila: SqlClient;
};

/** The only place that knows the drivers. Another engine = another adapter here. */
const createClient = (connectionString: string, applicationName: string): SqlClient => {
    const protocol = new URL(connectionString).protocol;
    switch (protocol) {
        case 'postgres:':
        case 'postgresql:':
            return new PostgresSqlClient(connectionString, applicationName);
        default:
            throw new Error(`No adapter for ${protocol} in src/database/adapters.`);
    }
};

export const openDatabases = (workerIndex: number): Databases => ({
    mila: createClient(env.databaseUrl, `mila-invest-api-e2e-worker-${workerIndex}`),
});

export const closeDatabases = async (databases: Databases): Promise<void> => {
    const clients = Object.values<SqlClient>(databases);
    await Promise.all(clients.map((client) => client.close()));
};
