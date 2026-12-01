import { type AnswersQuestions, type PerformsActivities, Task, type UsesAbilities } from '@serenity-js/core';

import { Paths } from '../../../api/paths';
import { type TestUser, TestUserSchema } from '../../../api/schemas';
import { ApiCall } from '../../interactions/api';
import { type ExpectedResponse, hasFields, HttpStatus, type StatusCode } from '../../support';
import { ifHappyPath, RememberSession, verifyResponse } from '../common';
import { type CountryCode, type CurrencyCode, unique } from './data';

interface InitialPosition {
    instrument_id: string;
    quantity: number;
}

/**
 * Creates the scenario's user with `POST /_testing/users`: custom balances and
 * positions, loaded by the ledger as fee-free deposits and buys. Verifies the
 * 201 and that the user belongs to the requested country, and then
 * It leaves their id, email, password and tokens in the notes (`RememberSession`), out of the report.
 *
 * Each scenario creates its own and asserts only on it: that is what allows
 * running the suite in parallel against a single database.
 *
 * ```ts
 * CreateTestUser.withBalance('8000000', 'COP').andPosition('ISA-CO', 5)
 * CreateTestUser.withoutBalance().expecting(HttpStatus.UnprocessableEntity, hasFields({ code: 'VALIDATION_ERROR' }))
 * ```
 */
export class CreateTestUser extends Task {
    static withoutBalance(country: CountryCode = 'CO'): CreateTestUser {
        return new CreateTestUser(country, {}, []);
    }

    static withBalance(amount: string, currency: CurrencyCode): CreateTestUser {
        return new CreateTestUser('CO', { [currency]: amount }, []);
    }

    private constructor(
        private readonly country: CountryCode,
        private readonly balances: Partial<Record<CurrencyCode, string>>,
        private readonly positions: readonly InitialPosition[],
        private readonly expectedStatus: StatusCode = HttpStatus.Created,
        private readonly expectedResponse: ExpectedResponse | undefined = ifHappyPath(
            expectedStatus,
            HttpStatus.Created,
            hasFields<TestUser>({ user: { country } }),
        ),
    ) {
        super(CreateTestUser.describe(country, balances, positions));
    }

    andBalance(amount: string, currency: CurrencyCode): CreateTestUser {
        return new CreateTestUser(this.country, { ...this.balances, [currency]: amount }, this.positions);
    }

    andPosition(instrument: string, quantity: number): CreateTestUser {
        return new CreateTestUser(this.country, this.balances, [
            ...this.positions,
            { instrument_id: instrument, quantity },
        ]);
    }

    fromCountry(country: CountryCode): CreateTestUser {
        return new CreateTestUser(country, this.balances, this.positions);
    }

    /** A status and content other than the happy-path ones. Goes at the end of the chain. */
    expecting(expectedStatus: StatusCode, expectedResponse?: ExpectedResponse): CreateTestUser {
        return new CreateTestUser(this.country, this.balances, this.positions, expectedStatus, expectedResponse);
    }

    override async performAs(actor: PerformsActivities & UsesAbilities & AnswersQuestions): Promise<void> {
        const password = unique.password();
        await actor.attemptsTo(
            ...ApiCall.post(Paths.testingUsers)
                .withBody({
                    password,
                    full_name: 'Licho Test',
                    country: this.country,
                    balances: this.balances,
                    positions: [...this.positions],
                })
                .expecting(TestUserSchema, HttpStatus.Created)
                .send(),
            ...verifyResponse(this.expectedStatus, this.expectedResponse),
        );
        if (this.expectedStatus === HttpStatus.Created) {
            // Taken directly: the notes don't show up in the report.
            await RememberSession(password, TestUserSchema).performAs(actor);
        }
    }

    private static describe(
        country: CountryCode,
        balances: Partial<Record<CurrencyCode, string>>,
        positions: readonly InitialPosition[],
    ): string {
        const parts = [
            ...Object.entries(balances).map(([currency, amount]) => `${currency} ${amount}`),
            ...positions.map((position) => `${position.quantity} ${position.instrument_id}`),
        ];
        return `#actor creates their test user in ${country}${parts.length > 0 ? ` with ${parts.join(', ')}` : ' with no balance'}`;
    }
}
