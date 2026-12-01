import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario } from '../../src/gherkin/gherkin';
import { AccountSteps, InstrumentSteps } from '../../src/screenplay/steps';

describe(Caracteristica('Detalle de un instrumento'), () => {
    const signedIn = AccountSteps.withoutBalance();

    it(Escenario('el detalle trae la ficha y la sesión del día', '@smoke', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Entonces(
                'el detalle de ISA debe mostrar su ficha en pesos colombianos',
                InstrumentSteps.showsCard('ISA-CO', { ticker: 'ISA', country: 'CO', type: 'STOCK', currency: 'COP' }),
            ),
        );
    });

    it(Escenario('un instrumento que no existe da 404', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Entonces(
                'el detalle de un instrumento que no existe debe rechazarse porque no se encuentra',
                InstrumentSteps.isRejected('NOEXISTE-CO', 'INSTRUMENT_NOT_FOUND'),
            ),
        );
    });

    it(Escenario('un id con formato inválido se rechaza antes de buscarlo', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Entonces(
                'el detalle de un id sin país debe rechazarse por formato inválido',
                InstrumentSteps.isRejected('isa', 'VALIDATION_ERROR', { field: 'id', code: 'INVALID_FORMAT' }),
            ),
        );
    });
});
