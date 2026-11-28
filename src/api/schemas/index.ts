/**
 * Los contratos de las respuestas, con nombre y por dominio.
 *
 * Ningún esquema se escribe acá: cada uno **apunta** al que
 * `scripts/sync-contract.ts` genera desde el OpenAPI de la API
 * (`contract.generated.ts`), que sigue siendo la única fuente de verdad. El
 * tipo sale del esquema con `z.infer`.
 */
export * from './ApiErrorSchema';
export * from './AuthSchemas';
export * from './AccountSchemas';
export * from './OrderSchemas';
export * from './MarketSchemas';
export * from './PortfolioSchemas';
export * from './PlatformSchemas';
