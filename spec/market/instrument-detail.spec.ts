import { Ensure } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario } from '../../src/gherkin/gherkin';
import { InstrumentDetailSchema } from '../../src/api/schemas';
import { TheResponseBody } from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import { ApiRejects, CreateTestUser, ViewInstrument } from '../../src/screenplay/tasks';

describe(Caracteristica('Detalle de un instrumento'), () => {
    const signedIn = CreateTestUser.withoutBalance();

    it(Escenario('el detalle trae la ficha y la sesión del día', '@smoke', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Cuando('abre el detalle de ISA', ViewInstrument.withId('ISA-CO')),
            Entonces(
                've la ficha de ISA en pesos colombianos',
                Ensure.that(
                    TheResponseBody.was(InstrumentDetailSchema),
                    hasFields({ ticker: 'ISA', country: 'CO', type: 'STOCK', currency: 'COP' }),
                ),
            ),
        );
    });

    it(Escenario('un instrumento que no existe da 404', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Cuando('pide un instrumento que no existe', ViewInstrument.withId('NOEXISTE-CO', HttpStatus.NotFound)),
            Entonces('la API dice que no lo encuentra', ApiRejects.with('INSTRUMENT_NOT_FOUND')),
        );
    });

    it(Escenario('un id con formato inválido se rechaza antes de buscarlo', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Cuando('pide un id sin país', ViewInstrument.withId('isa', HttpStatus.UnprocessableEntity)),
            Entonces('la API rechaza el formato', ApiRejects.with('VALIDATION_ERROR').inField('id', 'INVALID_FORMAT')),
        );
    });
});
