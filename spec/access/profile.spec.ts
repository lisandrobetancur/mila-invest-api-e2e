import { Ensure, equals } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { UserProfileSchema } from '../../src/api/schemas';
import { Row, TheResponseBody } from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import { ApiRejects, CreateTestUser, ViewProfile } from '../../src/screenplay/tasks';

describe(Caracteristica('Ver el propio perfil'), () => {
    it(Escenario('con su token ve sus datos, los mismos que hay en la base', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una sesión abierta', CreateTestUser.withoutBalance('MX')),
            Cuando('consulta su perfil', ViewProfile()),
            Entonces(
                've sus datos',
                Ensure.that(TheResponseBody.was(UserProfileSchema), hasFields({ country: 'MX', base_currency: 'MXN' })),
            ),
            Y(
                'coinciden con su fila en la base',
                Ensure.that(TheResponseBody.was(UserProfileSchema).id, equals(Row.ofUser().id)),
                Ensure.that(TheResponseBody.was(UserProfileSchema).email, equals(Row.ofUser().email)),
                Ensure.that(TheResponseBody.was(UserProfileSchema).document_last4, equals(Row.ofUser().document_last4)),
            ),
        );
    });

    it(Escenario('sin token no hay perfil', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Cuando('#actor pide su perfil sin token', ViewProfile.withoutToken(HttpStatus.Unauthorized)),
            Entonces('la API pide autenticarse', ApiRejects.with('AUTH_TOKEN_INVALID')),
        );
    });

    it(Escenario('con un token inválido tampoco', '@acceso'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Cuando(
                '#actor pide su perfil con un token inventado',
                ViewProfile.withToken('no.es-un.jwt', HttpStatus.Unauthorized),
            ),
            Entonces('la API rechaza el token', ApiRejects.with('AUTH_TOKEN_INVALID')),
        );
    });
});
