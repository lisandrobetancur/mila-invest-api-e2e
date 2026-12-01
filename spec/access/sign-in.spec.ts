import { Ensure, equals } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { LoginResponseSchema, UserProfileSchema } from '../../src/api/schemas';
import { Count, notes, TheResponseBody } from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import {
    ApiRejects,
    CreateTestUser,
    NewUser,
    RememberTokens,
    SignIn,
    ViewProfile,
} from '../../src/screenplay/tasks';

describe(Caracteristica('Iniciar sesión'), () => {
    it(Escenario('con credenciales correctas recibe un par de tokens que sirve', '@smoke', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta', CreateTestUser.withoutBalance()),
            Cuando('inicia sesión con su correo y su contraseña', SignIn.withTheirCredentials(), RememberTokens()),
            Entonces(
                'la API le da un access token de 15 minutos y un refresh token',
                Ensure.that(TheResponseBody.was(LoginResponseSchema), hasFields({ token_type: 'bearer', expires_in: 15 * 60 })),
            ),
            Y('la sesión nueva quedó en la base', Ensure.that(Count.ofActiveSessions(), equals(2))),
            Y(
                'con ese token puede ver su perfil',
                ViewProfile(),
                Ensure.that(TheResponseBody.was(UserProfileSchema).email, equals(notes().get('email'))),
            ),
        );
    });

    it(Escenario('con una contraseña incorrecta no entra', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta', CreateTestUser.withoutBalance()),
            Cuando('inicia sesión con una contraseña que no es la suya', SignIn.withWrongPassword(HttpStatus.Unauthorized)),
            Entonces('la API rechaza las credenciales', ApiRejects.with('AUTH_INVALID_CREDENTIALS')),
            Y('no se abrió ninguna sesión nueva', Ensure.that(Count.ofActiveSessions(), equals(1))),
        );
    });

    it(Escenario('con un correo que no existe recibe el mismo error', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Cuando(
                '#actor inicia sesión con un correo sin cuenta',
                SignIn.with(NewUser.from('CO').email, 'Cualquiera-123', HttpStatus.Unauthorized),
            ),
            Entonces('la API no dice si el correo existe', ApiRejects.with('AUTH_INVALID_CREDENTIALS')),
        );
    });
});
