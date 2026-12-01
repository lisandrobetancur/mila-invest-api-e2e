import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, EsquemaDelEscenario } from '../../src/gherkin/gherkin';
import { AccountSteps, PriceSteps } from '../../src/screenplay/steps';

describe(Caracteristica('Serie de precios'), () => {
    const signedIn = AccountSteps.withoutBalance();

    describe(EsquemaDelEscenario('cada rango devuelve su serie'), () => {
        const ranges = ['1D', '1W', '1M', '3M', '1Y'] as const;

        for (const range of ranges) {
            it(Escenario(`el rango ${range} trae puntos en la moneda del instrumento`, '@mercado'), async ({ actorCalled }) => {
                await actorCalled('Licho').attemptsTo(
                    Dado('que #actor inició sesión', signedIn),
                    Entonces(
                        `los precios de WALMEX en ${range} deben ser una serie no vacía de como mucho 400 puntos, en pesos mexicanos`,
                        PriceSteps.seriesIn('WALMEX-MX', range, 'MXN'),
                    ),
                );
            });
        }
    });

    it(Escenario('un rango que no existe se rechaza', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Entonces(
                'los precios en un rango de 2 días deben rechazarse por rango no permitido',
                PriceSteps.rejectsRange('ISA-CO', '2D', 'VALIDATION_ERROR', { field: 'range', code: 'NOT_ALLOWED' }),
            ),
        );
    });

    it(Escenario('los precios de un instrumento que no existe dan 404', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Entonces(
                'los precios de un instrumento inexistente deben rechazarse porque no se encuentra',
                PriceSteps.isRejected('NOEXISTE-PE', '1M', 'INSTRUMENT_NOT_FOUND'),
            ),
        );
    });
});
