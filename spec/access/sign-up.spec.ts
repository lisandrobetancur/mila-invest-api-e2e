import { Ensure, equals, includes, not, startsWith } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, EsquemaDelEscenario, Pero, Y } from '../../src/gherkin/gherkin';
import { RegisterResponseSchema } from '../../src/api/schemas';
import { Count, Row, TheResponseBody, type UserRow } from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import {
    ApiRejects,
    NewUser,
    RememberSession,
    SignUp,
    VerifyUserInDatabase,
} from '../../src/screenplay/tasks';

describe(Caracteristica('Crear una cuenta'), () => {
    it(Escenario('un registro válido crea el usuario con la contraseña hasheada', '@smoke', '@acceso'), async ({ actorCalled }) => {
        const data = NewUser.from('CO');
        await actorCalled('Licho').attemptsTo(
            Cuando('#actor se registra con sus datos', SignUp.with(data), RememberSession(data.password)),
            Entonces(
                'la API crea la cuenta y le devuelve sus tokens',
                Ensure.that(
                    TheResponseBody.was(RegisterResponseSchema),
                    hasFields({
                        user: { email: data.email, document_last4: data.document_number.slice(-4) },
                        tokens: { token_type: 'bearer' },
                    }),
                ),
            ),
            Y('el usuario quedó en la base', VerifyUserInDatabase(data)),
            Pero(
                'su contraseña está hasheada con argon2id, nunca en claro',
                Ensure.that(Row.ofUser().password_hash, startsWith('$argon2id$')),
                Ensure.that(Row.ofUser().password_hash, not(includes(data.password))),
            ),
            Y('tiene una sesión abierta', Ensure.that(Count.ofActiveSessions(), equals(1))),
        );
    });

    describe(EsquemaDelEscenario('la moneda base sale del país'), () => {
        const examples = [
            { country: 'CO', currency: 'COP', document: 'CC' },
            { country: 'MX', currency: 'MXN', document: 'CURP' },
            { country: 'PE', currency: 'PEN', document: 'DNI' },
        ] as const;

        for (const example of examples) {
            it(Escenario(`en ${example.country} con ${example.document} la moneda base es ${example.currency}`, '@acceso'), async ({ actorCalled }) => {
                const data = NewUser.from(example.country);
                await actorCalled('Licho').attemptsTo(
                    Cuando(`#actor se registra en ${example.country}`, SignUp.with(data), RememberSession(data.password)),
                    Entonces(
                        `su moneda base es ${example.currency}`,
                        Ensure.that(
                            TheResponseBody.was(RegisterResponseSchema),
                            hasFields({ user: { base_currency: example.currency, document_type: example.document } }),
                        ),
                    ),
                    Y(
                        'así quedó en la base',
                        VerifyUserInDatabase(data, hasFields<UserRow>({ base_currency: example.currency })),
                    ),
                );
            });
        }
    });

    it(Escenario('no se puede registrar un correo repetido', '@acceso'), async ({ actorCalled }) => {
        const data = NewUser.from('CO');
        const other = { ...NewUser.from('CO'), email: data.email.toUpperCase() };
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor ya tiene una cuenta', SignUp.with(data)),
            Cuando('alguien se registra con el mismo correo en mayúsculas', SignUp.with(other, HttpStatus.Conflict)),
            Entonces('la API lo rechaza', ApiRejects.with('AUTH_EMAIL_TAKEN')),
            Y('en la base sigue habiendo un solo usuario con ese correo', Ensure.that(Count.ofUsersWithEmail(data.email), equals(1))),
        );
    });

    it(Escenario('no se puede registrar un documento repetido en el mismo país', '@acceso'), async ({ actorCalled }) => {
        const data = NewUser.from('PE');
        const other = { ...NewUser.from('PE'), document_number: data.document_number };
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor ya tiene una cuenta', SignUp.with(data)),
            Cuando('alguien se registra con su mismo documento', SignUp.with(other, HttpStatus.Conflict)),
            Entonces('la API lo rechaza', ApiRejects.with('AUTH_DOCUMENT_TAKEN')),
            Y('ese otro usuario no quedó en la base', Ensure.that(Count.ofUsersWithEmail(other.email), equals(0))),
        );
    });

    it(Escenario('los datos inválidos se rechazan campo por campo', '@acceso'), async ({ actorCalled }) => {
        const data = { ...NewUser.from('CO'), email: 'no-es-un-correo', password: 'corta' };
        await actorCalled('Licho').attemptsTo(
            Cuando('#actor se registra con un correo y una contraseña inválidos', SignUp.with(data, HttpStatus.UnprocessableEntity)),
            Entonces(
                'la API dice qué campos están mal',
                ApiRejects.with('VALIDATION_ERROR').inField('email', 'INVALID_FORMAT').inField('password', 'TOO_SHORT'),
            ),
            Y('no quedó ningún usuario', Ensure.that(Count.ofUsersWithEmail(data.email), equals(0))),
        );
    });
});
