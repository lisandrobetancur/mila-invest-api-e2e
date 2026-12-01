import { randomBytes, randomInt } from 'node:crypto';

import type { RequestBody } from '../../contract/contract.generated';

/**
 * Unique data per scenario: no scenario depends on another or on what a
 * previous run left behind, so they run in parallel and in any order.
 */
const suffix = (): string => randomBytes(5).toString('hex');

const digits = (count: number): string => Array.from({ length: count }, () => String(randomInt(10))).join('');

const letters = (count: number): string =>
    Array.from({ length: count }, () => String.fromCharCode(65 + randomInt(26))).join('');

export type CountryCode = 'CO' | 'MX' | 'PE';
export type CurrencyCode = 'COP' | 'MXN' | 'PEN';
export type SignUpData = RequestBody<'postAuthRegister'>;

/** A valid document for the country, following §8.2 of `domain-rules.md`. */
const documentFor = (country: CountryCode): Pick<SignUpData, 'document_type' | 'document_number'> => {
    switch (country) {
        case 'CO':
            return { document_type: 'CC', document_number: `1${digits(9)}` };
        case 'MX':
            return { document_type: 'CURP', document_number: `${letters(4)}${digits(6)}H${letters(5)}0${digits(1)}` };
        case 'PE':
            return { document_type: 'DNI', document_number: digits(8) };
    }
};

export const unique = {
    email: (): string => `licho.${suffix()}@example.com`,
    /** A throwaway password that meets the API's rules; not a real secret. */
    password: (): string => `Pass-${suffix()}9`,
};

export const NewUser = {
    /** Valid, unique sign-up data for a country. */
    from: (country: CountryCode): SignUpData => ({
        email: unique.email(),
        password: unique.password(),
        full_name: 'Licho Test',
        country,
        ...documentFor(country),
    }),
};

/**
 * The demo account seeded by `db:seed` (see `mila-invest-api/docs/domain-rules.md`).
 * It is public and shared: scenarios do not trade with it, and only the serial
 * project uses it (login is limited to 5 per minute per IP + email).
 */
export const DemoAccount = {
    email: 'demo@milainvest.app',
    password: 'Demo1234!',
    positions: ['BAP-PE:10', 'ECOPETROL-CO:120', 'WALMEX-MX:50'],
} as const;
