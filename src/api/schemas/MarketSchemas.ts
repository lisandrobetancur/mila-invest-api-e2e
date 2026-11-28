import type { z } from 'zod';

import { Esquemas } from '../../screenplay/contract/contract.generated';

/** `GET /instruments`: una página de instrumentos y el cursor de la siguiente. */
export const InstrumentListSchema = Esquemas.getInstruments;
export type InstrumentList = z.infer<typeof InstrumentListSchema>;

export const InstrumentSchema = InstrumentListSchema.shape.items.element;
export type Instrument = z.infer<typeof InstrumentSchema>;

/** `GET /instruments/{id}`: el instrumento con su detalle del día. */
export const InstrumentDetailSchema = Esquemas.getInstrumentsById;
export type InstrumentDetail = z.infer<typeof InstrumentDetailSchema>;

/** `GET /instruments/{id}/prices`: los puntos de precio de un rango. */
export const PriceHistorySchema = Esquemas.getInstrumentsByIdPrices;
export type PriceHistory = z.infer<typeof PriceHistorySchema>;

/** `GET /meta/countries`: los países, con su moneda, documentos y mercado. */
export const CountryListSchema = Esquemas.getMetaCountries;
export type CountryList = z.infer<typeof CountryListSchema>;

export const CountrySchema = CountryListSchema.element;
export type Country = z.infer<typeof CountrySchema>;
