/**
 * The response contracts, named and grouped by domain.
 *
 * No schema is written here: each one **points** to the one
 * `scripts/sync-contract.ts` generates from the API's OpenAPI
 * (`contract.generated.ts`), which remains the single source of truth. The
 * type comes from the schema with `z.infer`.
 */
export * from './ApiErrorSchema';
export * from './AuthSchemas';
export * from './AccountSchemas';
export * from './OrderSchemas';
export * from './MarketSchemas';
export * from './PortfolioSchemas';
export * from './PlatformSchemas';
