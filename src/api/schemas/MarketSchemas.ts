import type { z } from 'zod';

import { MarketResponses } from '../../screenplay/contract/market.generated';

/** `GET /instruments`: a page of instruments and the cursor of the next one. */
export const InstrumentListSchema = MarketResponses.getInstruments;
export type InstrumentList = z.infer<typeof InstrumentListSchema>;

export const InstrumentSchema = InstrumentListSchema.shape.items.element;
export type Instrument = z.infer<typeof InstrumentSchema>;

/** `GET /instruments/{id}`: the instrument with its daily detail. */
export const InstrumentDetailSchema = MarketResponses.getInstrumentsById;
export type InstrumentDetail = z.infer<typeof InstrumentDetailSchema>;

/** `GET /instruments/{id}/prices`: the price points of a range. */
export const PriceHistorySchema = MarketResponses.getInstrumentsByIdPrices;
export type PriceHistory = z.infer<typeof PriceHistorySchema>;

/** `GET /meta/countries`: the countries, with their currency, documents and market. */
export const CountryListSchema = MarketResponses.getMetaCountries;
export type CountryList = z.infer<typeof CountryListSchema>;

export const CountrySchema = CountryListSchema.element;
export type Country = z.infer<typeof CountrySchema>;
