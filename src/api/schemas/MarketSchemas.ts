import type { z } from 'zod';

import { Schemas } from '../../screenplay/contract/contract.generated';

/** `GET /instruments`: a page of instruments and the cursor of the next one. */
export const InstrumentListSchema = Schemas.getInstruments;
export type InstrumentList = z.infer<typeof InstrumentListSchema>;

export const InstrumentSchema = InstrumentListSchema.shape.items.element;
export type Instrument = z.infer<typeof InstrumentSchema>;

/** `GET /instruments/{id}`: the instrument with its daily detail. */
export const InstrumentDetailSchema = Schemas.getInstrumentsById;
export type InstrumentDetail = z.infer<typeof InstrumentDetailSchema>;

/** `GET /instruments/{id}/prices`: the price points of a range. */
export const PriceHistorySchema = Schemas.getInstrumentsByIdPrices;
export type PriceHistory = z.infer<typeof PriceHistorySchema>;

/** `GET /meta/countries`: the countries, with their currency, documents and market. */
export const CountryListSchema = Schemas.getMetaCountries;
export type CountryList = z.infer<typeof CountryListSchema>;

export const CountrySchema = CountryListSchema.element;
export type Country = z.infer<typeof CountrySchema>;
