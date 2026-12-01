import { env } from './config/env';

/**
 * Fails fast and with a clear message if the API doesn't respond to `/health`.
 * The suite doesn't start the API: docker compose does that, outside.
 */
export default async function globalSetup(): Promise<void> {
    const url = new URL('/health', env.baseUrl).toString();
    let detail: string;
    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(env.timeouts.health) });
        if (response.ok) return;
        detail = `GET /health responded ${response.status}: ${await response.text()}`;
    } catch (error) {
        detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    }
    throw new Error(
        [
            `The MILA Invest API is not responding at ${env.baseUrl} (${detail}).`,
            'Start it from mila-invest-api with:',
            '    DB_HOST_PORT=5433 docker compose up',
            'or point the suite at another one with BASE_URL.',
        ].join('\n'),
    );
}
