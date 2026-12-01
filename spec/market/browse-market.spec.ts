import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, EsquemaDelEscenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, MarketSteps } from '../../src/screenplay/steps';

/**
 * The catalog is the seed's (13 instruments, sorted by country and ticker) and
 * no scenario modifies it: listing it is deterministic.
 */
describe(Caracteristica('Explorar el mercado'), () => {
    const signedIn = AccountSteps.withoutBalance();

    describe(EsquemaDelEscenario('el listado se filtra por país'), () => {
        const examples = [
            { country: 'CO', count: 5 },
            { country: 'MX', count: 4 },
            { country: 'PE', count: 4 },
        ] as const;

        for (const example of examples) {
            it(Escenario(`en ${example.country} hay ${example.count} instrumentos`, '@mercado'), async ({ actorCalled }) => {
                await actorCalled('Licho').attemptsTo(
                    Dado('que #actor inició sesión', signedIn),
                    Entonces(
                        `el mercado filtrado por ${example.country} debe mostrar solo sus ${example.count} instrumentos`,
                        MarketSteps.listsCountry(example.country, example.count),
                    ),
                );
            });
        }
    });

    it(Escenario('país y tipo se combinan', '@smoke', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Entonces(
                'los ETF de Colombia deben ser solo ICOLCAP, en una sola página',
                MarketSteps.listsExactly({ country: 'CO', type: 'ETF' }, ['ICOLCAP-CO'], { lastPage: true }),
            ),
        );
    });

    it(Escenario('la búsqueda mira el ticker y el nombre', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Entonces('la búsqueda de "ecopetrol" debe encontrar Ecopetrol', MarketSteps.listsExactly({ q: 'ecopetrol' }, ['ECOPETROL-CO'])),
        );
    });

    it(Escenario('la paginación por cursor recorre todo sin repetir', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Entonces(
                'la primera página de a 5 deben ser los 5 de Colombia, y debe haber más',
                MarketSteps.firstPageHas(5, ['ECOPETROL-CO', 'GEB-CO', 'ICOLCAP-CO', 'ISA-CO', 'PFBCOLOM-CO']),
            ),
            Y(
                'la página siguiente deben ser México y el primero de Perú',
                MarketSteps.nextPageHas(5, ['AMXB-MX', 'CEMEXCPO-MX', 'GFNORTEO-MX', 'WALMEX-MX', 'BAP-PE']),
            ),
            Y(
                'la última página deben ser los tres que quedan, sin más páginas',
                MarketSteps.lastPageHas(5, ['BVN-PE', 'FERREYC1-PE', 'SCCO-PE']),
            ),
        );
    });

    it(Escenario('un límite por encima de 100 se rechaza', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Entonces(
                'pedir 101 instrumentos por página debe rechazarse por límite demasiado grande',
                MarketSteps.rejectsFilters({ limit: 101 }, 'VALIDATION_ERROR', { field: 'limit', code: 'TOO_LARGE' }),
            ),
        );
    });

    it(Escenario('sin sesión no se ve el mercado', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Entonces(
                'explorar el mercado sin haber iniciado sesión debe pedir autenticarse, sin mostrar instrumentos',
                MarketSteps.isRefusedWithoutSession(),
            ),
        );
    });
});
