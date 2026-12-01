import { isSafeNumber, parse } from 'lossless-json';

/**
 * Axios `transformResponse`: parses JSON without losing digits.
 *
 * The API sends amounts as decimal strings (`"8000000.00"`), so they already
 * arrive exact; this covers what does travel as a number (quantities,
 * volume): a number that `JSON.parse` would change (more than ~15 significant
 * digits) arrives as its original text. Anything that isn't JSON passes through untouched.
 */
export function parseJsonLosslessly(data: unknown): unknown {
    if (typeof data !== 'string' || data.trim() === '') {
        return data;
    }
    try {
        return parse(data, null, (value: string) => (isSafeNumber(value) ? Number(value) : value));
    } catch {
        return data;
    }
}
