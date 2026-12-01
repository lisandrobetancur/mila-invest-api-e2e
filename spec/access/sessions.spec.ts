import { Ensure, equals } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Pero, Y } from '../../src/gherkin/gherkin';
import { RefreshResponseSchema } from '../../src/api/schemas';
import { Count, TheResponseBody, TheResponseStatus } from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import { ApiRejects, CreateTestUser, RefreshSession, RememberTokens, SignOut } from '../../src/screenplay/tasks';

describe(Caracteristica('Renovar y cerrar la sesión'), () => {
    it(Escenario('el refresh rota el par y el token usado ya no sirve', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una sesión abierta', CreateTestUser.withoutBalance()),
            Cuando('renueva su sesión', RefreshSession(), RememberTokens()),
            Entonces('recibe un par nuevo', Ensure.that(TheResponseBody.was(RefreshResponseSchema), hasFields({ token_type: 'bearer' }))),
            Y('en la base sigue con una sola sesión activa', Ensure.that(Count.ofActiveSessions(), equals(1))),
            Pero('si alguien reusa el refresh anterior', RefreshSession.withPreviousToken(HttpStatus.Unauthorized)),
            Entonces('la API lo rechaza', ApiRejects.with('AUTH_REFRESH_INVALID')),
            Y(
                'cierra toda la cadena: tampoco sirve el token nuevo',
                RefreshSession.withCurrentToken(HttpStatus.Unauthorized),
                ApiRejects.with('AUTH_REFRESH_INVALID'),
                Ensure.that(Count.ofActiveSessions(), equals(0)),
            ),
        );
    });

    it(Escenario('cerrar sesión invalida el refresh token', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una sesión abierta', CreateTestUser.withoutBalance()),
            Cuando('cierra su sesión', SignOut()),
            Entonces('la API confirma sin contenido', Ensure.that(TheResponseStatus.was(), equals(HttpStatus.NoContent))),
            Y('su sesión quedó revocada en la base', Ensure.that(Count.ofActiveSessions(), equals(0))),
            Y(
                'su refresh token ya no renueva nada',
                RefreshSession.withCurrentToken(HttpStatus.Unauthorized),
                ApiRejects.with('AUTH_REFRESH_INVALID'),
            ),
        );
    });
});
