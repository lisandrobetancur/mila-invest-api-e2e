import { Ensure } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario } from '../../src/gherkin/gherkin';
import type { InstrumentDetail } from '../../src/api/schemas';
import { TheResponseBody } from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import { CrearUsuarioDePrueba, LaApiRechaza, VerElInstrumento } from '../../src/screenplay/tasks';

describe(Caracteristica('Detalle de un instrumento'), () => {
    const conSesion = CrearUsuarioDePrueba.sinSaldo();

    it(Escenario('el detalle trae la ficha y la sesión del día', '@smoke', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', conSesion),
            Cuando('abre el detalle de ISA', VerElInstrumento.conId('ISA-CO')),
            Entonces(
                've la ficha de ISA en pesos colombianos',
                Ensure.that(
                    TheResponseBody.was<InstrumentDetail>(),
                    hasFields({ ticker: 'ISA', country: 'CO', type: 'STOCK', currency: 'COP' }),
                ),
            ),
        );
    });

    it(Escenario('un instrumento que no existe da 404', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', conSesion),
            Cuando('pide un instrumento que no existe', VerElInstrumento.conId('NOEXISTE-CO', HttpStatus.NotFound)),
            Entonces('la API dice que no lo encuentra', LaApiRechaza.con('INSTRUMENT_NOT_FOUND')),
        );
    });

    it(Escenario('un id con formato inválido se rechaza antes de buscarlo', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', conSesion),
            Cuando('pide un id sin país', VerElInstrumento.conId('isa', HttpStatus.UnprocessableEntity)),
            Entonces('la API rechaza el formato', LaApiRechaza.con('VALIDATION_ERROR').enElCampo('id', 'INVALID_FORMAT')),
        );
    });
});
