import { Ensure, isGreaterThan, isLessThan } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, EsquemaDelEscenario } from '../../src/gherkin/gherkin';
import { PriceHistorySchema } from '../../src/api/schemas';
import { TheResponseBody } from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import { ApiRejects, CreateTestUser, ViewPrices } from '../../src/screenplay/tasks';

const prices = () => TheResponseBody.was(PriceHistorySchema);

describe(Caracteristica('Serie de precios'), () => {
    const signedIn = CreateTestUser.withoutBalance();

    describe(EsquemaDelEscenario('cada rango devuelve su serie'), () => {
        const ranges = ['1D', '1W', '1M', '3M', '1Y'] as const;

        for (const range of ranges) {
            it(Escenario(`el rango ${range} trae puntos en la moneda del instrumento`, '@mercado'), async ({ actorCalled }) => {
                await actorCalled('Licho').attemptsTo(
                    Dado('que #actor inició sesión', signedIn),
                    Cuando(`pide los precios de WALMEX en ${range}`, ViewPrices.of('WALMEX-MX').inRange(range)),
                    Entonces(
                        'recibe una serie no vacía de como mucho 400 puntos, en pesos mexicanos',
                        Ensure.that(prices(), hasFields({ range, currency: 'MXN' })),
                        Ensure.that(prices().points.length, isGreaterThan(0)),
                        Ensure.that(prices().points.length, isLessThan(401)),
                    ),
                );
            });
        }
    });

    it(Escenario('un rango que no existe se rechaza', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Cuando(
                'pide los precios en un rango de 2 días',
                ViewPrices.of('ISA-CO').inInvalidRange('2D', HttpStatus.UnprocessableEntity),
            ),
            Entonces('la API rechaza el rango', ApiRejects.with('VALIDATION_ERROR').inField('range', 'NOT_ALLOWED')),
        );
    });

    it(Escenario('los precios de un instrumento que no existe dan 404', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Cuando(
                'pide los precios de un instrumento inexistente',
                ViewPrices.of('NOEXISTE-PE').inRange('1M', HttpStatus.NotFound),
            ),
            Entonces('la API dice que no lo encuentra', ApiRejects.with('INSTRUMENT_NOT_FOUND')),
        );
    });
});
