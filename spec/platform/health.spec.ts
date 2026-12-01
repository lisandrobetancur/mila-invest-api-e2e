import { Ensure } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Entonces, Escenario } from '../../src/gherkin/gherkin';
import { HealthSchema } from '../../src/api/schemas';
import { TheResponseBody } from '../../src/screenplay/questions';
import { hasFields } from '../../src/screenplay/support';
import { CheckHealth } from '../../src/screenplay/tasks';

describe(Caracteristica('Salud del servicio'), () => {
    it(Escenario('la API y su base responden', '@smoke', '@plataforma'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Cuando('#actor consulta la salud de la API', CheckHealth()),
            Entonces(
                'la API dice que ella y su base están bien',
                Ensure.that(TheResponseBody.was(HealthSchema), hasFields({ status: 'ok', db: 'ok' })),
            ),
        );
    });
});
