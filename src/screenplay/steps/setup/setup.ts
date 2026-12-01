import { type CountryCode, CreateTestUser, type CurrencyCode } from '../../tasks';

/**
 * A new user, already signed in: the task itself, so the report shows it right
 * under the Gherkin step. `CreateTestUser` verifies its call (status, schema
 * and content) and remembers the session.
 *
 * ```ts
 * AccountSteps.withBalance('2000000', 'COP').andPosition('ISA-CO', 3)
 * ```
 */
export const AccountSteps = {
    /** A new user with no money, in that country (Colombia by default). */
    withoutBalance: (country: CountryCode = 'CO'): CreateTestUser => CreateTestUser.withoutBalance(country),

    /** A new user with that balance. */
    withBalance: (amount: string, currency: CurrencyCode): CreateTestUser => CreateTestUser.withBalance(amount, currency),
};
