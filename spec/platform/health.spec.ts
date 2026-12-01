import { describe, it } from '../../src/fixtures';
import { Caracteristica, Entonces, Escenario } from '../../src/gherkin/gherkin';
import { HealthSteps } from '../../src/screenplay/steps';

describe(Caracteristica('Salud del servicio'), () => {
    it(Escenario('la API y su base responden', '@smoke', '@plataforma'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Entonces('al consultar la salud de la API, ella y su base deben estar bien', HealthSteps.isOk()),
        );
    });
});
