import type { z } from 'zod';

import { Esquemas } from '../../screenplay/contract/contract.generated';

/** `GET /health`. */
export const HealthSchema = Esquemas.getHealth;
export type Health = z.infer<typeof HealthSchema>;

// ---------- control de la API (`/_testing`) ----------

/** `POST /_testing/users`: el usuario de prueba y su par de tokens. */
export const TestUserSchema = Esquemas.postTestingUsers;
export type TestUser = z.infer<typeof TestUserSchema>;

/** `GET /_testing/ledger`: las invariantes de la doble partida. */
export const LedgerCheckSchema = Esquemas.getTestingLedger;
export type LedgerCheck = z.infer<typeof LedgerCheckSchema>;

/** `POST /_testing/clock`. */
export const ClockSchema = Esquemas.postTestingClock;
export type Clock = z.infer<typeof ClockSchema>;

/** `POST /_testing/market/{country}`. */
export const MarketOverrideSchema = Esquemas.postTestingMarketByCountry;
export type MarketOverride = z.infer<typeof MarketOverrideSchema>;

/** `POST /_testing/prices/{instrument_id}`. */
export const FrozenPriceSchema = Esquemas.postTestingPricesByInstrumentId;
export type FrozenPrice = z.infer<typeof FrozenPriceSchema>;
