import type { z } from 'zod';

import { Schemas } from '../../screenplay/contract/contract.generated';

/** `GET /health`. */
export const HealthSchema = Schemas.getHealth;
export type Health = z.infer<typeof HealthSchema>;

// ---------- API control (`/_testing`) ----------

/** `POST /_testing/users`: the test user and their token pair. */
export const TestUserSchema = Schemas.postTestingUsers;
export type TestUser = z.infer<typeof TestUserSchema>;

/** `GET /_testing/ledger`: the double-entry invariants. */
export const LedgerCheckSchema = Schemas.getTestingLedger;
export type LedgerCheck = z.infer<typeof LedgerCheckSchema>;

/** `POST /_testing/clock`. */
export const ClockSchema = Schemas.postTestingClock;
export type Clock = z.infer<typeof ClockSchema>;

/** `POST /_testing/market/{country}`. */
export const MarketOverrideSchema = Schemas.postTestingMarketByCountry;
export type MarketOverride = z.infer<typeof MarketOverrideSchema>;

/** `POST /_testing/prices/{instrument_id}`. */
export const FrozenPriceSchema = Schemas.postTestingPricesByInstrumentId;
export type FrozenPrice = z.infer<typeof FrozenPriceSchema>;
