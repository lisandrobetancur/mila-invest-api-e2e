import { Ensure, equals } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { LedgerCheckSchema, UserProfileSchema } from '../../src/api/schemas';
import { Count, notes, Rows, TheResponseBody } from '../../src/screenplay/questions';
import { hasFields } from '../../src/screenplay/support';
import {
    CreateTestUser,
    DemoAccount,
    RememberProfile,
    RememberTokens,
    ResetData,
    SignIn,
    VerifyLedger,
    ViewProfile,
} from '../../src/screenplay/tasks';

/**
 * Serial: `POST /_testing/reset` truncates the whole database. Runs in
 * `api-serial`, after the whole parallel project.
 */
describe(Caracteristica('Restablecer los datos de prueba'), () => {
    it(Escenario('el reset borra todo y vuelve a sembrar la cuenta demo', '@plataforma', '@reset'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene un usuario de prueba', CreateTestUser.withBalance('1000', 'COP')),
            Cuando('restablece los datos de la API', ResetData()),
            Entonces('su usuario ya no existe', Ensure.that(Count.ofUsersWithEmail(notes().get('email')), equals(0))),
            Y(
                'la cuenta demo vuelve a estar, con sus posiciones sembradas',
                SignIn.withDemoAccount(),
                RememberTokens(),
                ViewProfile(),
                RememberProfile(),
                Ensure.that(TheResponseBody.was(UserProfileSchema), hasFields({ email: DemoAccount.email })),
                Ensure.that(Rows.ofPositions(), equals([...DemoAccount.positions])),
            ),
            Y(
                'el ledger cuadra',
                VerifyLedger(),
                Ensure.that(TheResponseBody.was(LedgerCheckSchema), hasFields({ balanced: true })),
            ),
        );
    });
});
