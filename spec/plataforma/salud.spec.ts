import { Ensure } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Entonces, Escenario } from '../../src/gherkin/gherkin';
import type { Health } from '../../src/api/schemas';
import { TheResponseBody } from '../../src/screenplay/questions';
import { hasFields } from '../../src/screenplay/support';
import { ConsultarLaSalud } from '../../src/screenplay/tasks';

describe(Caracteristica('Salud del servicio'), () => {
    it(Escenario('la API y su base responden', '@smoke', '@plataforma'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Cuando('#actor consulta la salud de la API', ConsultarLaSalud()),
            Entonces(
                'la API dice que ella y su base están bien',
                Ensure.that(TheResponseBody.was<Health>(), hasFields({ status: 'ok', db: 'ok' })),
            ),
        );
    });
});
