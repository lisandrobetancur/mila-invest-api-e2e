import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, EsquemaDelEscenario, Pero, Y } from '../../src/gherkin/gherkin';
import { NewUser, SessionSteps, SignUpSteps, UserSteps } from '../../src/screenplay/steps';

describe(Caracteristica('Crear una cuenta'), () => {
    it(Escenario('un registro válido crea el usuario con la contraseña hasheada', '@smoke', '@acceso'), async ({ actorCalled }) => {
        const data = NewUser.from('CO');
        await actorCalled('Licho').attemptsTo(
            Entonces('el registro de #actor con sus datos debe crear la cuenta y devolverle sus tokens', SignUpSteps.createsAccount(data)),
            Y('el usuario debe quedar en la base', UserSteps.isRecordedInDatabase(data)),
            Pero('su contraseña debe estar hasheada con argon2id, nunca en claro', UserSteps.passwordIsHashed(data.password)),
            Y('debe tener una sesión abierta', SessionSteps.activeAre(1)),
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
                    Entonces(
                        `al registrarse en ${example.country}, la moneda base de #actor debe ser ${example.currency}`,
                        SignUpSteps.createsAccountWithBaseCurrency(data, example.currency, example.document),
                    ),
                    Y('así debe quedar en la base', UserSteps.isRecordedInDatabase(data, { base_currency: example.currency })),
                );
            });
        }
    });

    it(Escenario('no se puede registrar un correo repetido', '@acceso'), async ({ actorCalled }) => {
        const data = NewUser.from('CO');
        const other = { ...NewUser.from('CO'), email: data.email.toUpperCase() };
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor ya tiene una cuenta', SignUpSteps.alreadyHasAccount(data)),
            Entonces(
                'el registro de alguien con el mismo correo en mayúsculas debe rechazarse',
                SignUpSteps.isRejected(other, 'AUTH_EMAIL_TAKEN'),
            ),
            Y('en la base debe seguir habiendo un solo usuario con ese correo', UserSteps.withEmailAre(data.email, 1)),
        );
    });

    it(Escenario('no se puede registrar un documento repetido en el mismo país', '@acceso'), async ({ actorCalled }) => {
        const data = NewUser.from('PE');
        const other = { ...NewUser.from('PE'), document_number: data.document_number };
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor ya tiene una cuenta', SignUpSteps.alreadyHasAccount(data)),
            Entonces(
                'el registro de alguien con su mismo documento debe rechazarse',
                SignUpSteps.isRejected(other, 'AUTH_DOCUMENT_TAKEN'),
            ),
            Y('ese otro usuario no debe quedar en la base', UserSteps.withEmailAre(other.email, 0)),
        );
    });

    it(Escenario('los datos inválidos se rechazan campo por campo', '@acceso'), async ({ actorCalled }) => {
        const data = { ...NewUser.from('CO'), email: 'no-es-un-correo', password: 'corta' };
        await actorCalled('Licho').attemptsTo(
            Entonces(
                'el registro de #actor con un correo y una contraseña inválidos debe rechazarse indicando qué campos están mal',
                SignUpSteps.isRejected(
                    data,
                    'VALIDATION_ERROR',
                    { field: 'email', code: 'INVALID_FORMAT' },
                    { field: 'password', code: 'TOO_SHORT' },
                ),
            ),
            Y('no debe quedar ningún usuario', UserSteps.withEmailAre(data.email, 0)),
        );
    });
});
