/**
 * Every API path the suite calls, written by hand. Path params go in braces
 * (`{id}`) and `ApiCall` fills them from `withPathParams`.
 *
 * Each task says in its `ApiCall` what the path needs (`authenticated()`,
 * `withIdempotencyKey()`) and which schema the response must satisfy (`expecting`).
 */
export const Paths = {
    health: '/health',

    authRegister: '/api/v1/auth/register',
    authLogin: '/api/v1/auth/login',
    authRefresh: '/api/v1/auth/refresh',
    authLogout: '/api/v1/auth/logout',
    me: '/api/v1/me',

    metaCountries: '/api/v1/meta/countries',
    instruments: '/api/v1/instruments',
    instrumentById: '/api/v1/instruments/{id}',
    instrumentPrices: '/api/v1/instruments/{id}/prices',

    accounts: '/api/v1/accounts',
    accountDeposits: '/api/v1/accounts/{currency}/deposits',

    orders: '/api/v1/orders',
    ordersPreview: '/api/v1/orders/preview',
    orderById: '/api/v1/orders/{id}',

    portfolio: '/api/v1/portfolio',
    transactions: '/api/v1/transactions',
    dashboardSummary: '/api/v1/dashboard/summary',

    testingClock: '/api/v1/_testing/clock',
    testingLedger: '/api/v1/_testing/ledger',
    testingMarketByCountry: '/api/v1/_testing/market/{country}',
    testingPricesByInstrumentId: '/api/v1/_testing/prices/{instrument_id}',
    testingReset: '/api/v1/_testing/reset',
    testingUsers: '/api/v1/_testing/users',
} as const;

export type Path = (typeof Paths)[keyof typeof Paths];
