import { containItemsWhereEachItem, Ensure, equals, not } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, EsquemaDelEscenario, Y } from '../../src/gherkin/gherkin';
import { InstrumentListSchema } from '../../src/api/schemas';
import { TheResponse, TheResponseBody, TheResponseStatus } from '../../src/screenplay/questions';
import { hasFields, HttpStatus } from '../../src/screenplay/support';
import {
    ApiRejects,
    BrowseMarket,
    CreateTestUser,
    RememberNextPage,
    ViewNextPage,
} from '../../src/screenplay/tasks';

/**
 * The catalog is the seed's (13 instruments, sorted by country and ticker) and
 * no scenario modifies it: listing it is deterministic.
 */
const page = () => TheResponseBody.was(InstrumentListSchema);

describe(Caracteristica('Explorar el mercado'), () => {
    const signedIn = CreateTestUser.withoutBalance();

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
                    Cuando(`filtra el mercado por ${example.country}`, BrowseMarket.with({ country: example.country })),
                    Entonces(
                        `ve solo los ${example.count} instrumentos de ${example.country}`,
                        Ensure.that(TheResponse.itemCount(), equals(example.count)),
                        Ensure.that(page().items, containItemsWhereEachItem(hasFields({ country: example.country }))),
                    ),
                );
            });
        }
    });

    it(Escenario('país y tipo se combinan', '@smoke', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Cuando('busca los ETF de Colombia', BrowseMarket.with({ country: 'CO', type: 'ETF' })),
            Entonces(
                'encuentra solo ICOLCAP',
                Ensure.that(TheResponse.valuesOf('id'), equals(['ICOLCAP-CO'])),
                Ensure.that(page(), hasFields({ next_cursor: null })),
            ),
        );
    });

    it(Escenario('la búsqueda mira el ticker y el nombre', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Cuando('busca "ecopetrol"', BrowseMarket.with({ q: 'ecopetrol' })),
            Entonces('encuentra Ecopetrol', Ensure.that(TheResponse.valuesOf('id'), equals(['ECOPETROL-CO']))),
        );
    });

    it(Escenario('la paginación por cursor recorre todo sin repetir', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Cuando('pide el mercado de a 5', BrowseMarket.with({ limit: 5 }), RememberNextPage()),
            Entonces(
                'la primera página son los 5 de Colombia y hay más',
                Ensure.that(
                    TheResponse.valuesOf('id'),
                    equals(['ECOPETROL-CO', 'GEB-CO', 'ICOLCAP-CO', 'ISA-CO', 'PFBCOLOM-CO']),
                ),
                Ensure.that(
                    page().as((list) => list.next_cursor),
                    not(equals(null)),
                ),
            ),
            Cuando('pide la página siguiente', ViewNextPage(5), RememberNextPage()),
            Entonces(
                'siguen México y el primero de Perú',
                Ensure.that(TheResponse.valuesOf('id'), equals(['AMXB-MX', 'CEMEXCPO-MX', 'GFNORTEO-MX', 'WALMEX-MX', 'BAP-PE'])),
            ),
            Cuando('pide la última', ViewNextPage(5)),
            Entonces(
                'quedan tres y no hay más páginas',
                Ensure.that(TheResponse.valuesOf('id'), equals(['BVN-PE', 'FERREYC1-PE', 'SCCO-PE'])),
                Ensure.that(page(), hasFields({ next_cursor: null })),
            ),
        );
    });

    it(Escenario('un límite por encima de 100 se rechaza', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor inició sesión', signedIn),
            Cuando('pide 101 instrumentos por página', BrowseMarket.with({ limit: 101 }, HttpStatus.UnprocessableEntity)),
            Entonces('la API rechaza el límite', ApiRejects.with('VALIDATION_ERROR').inField('limit', 'TOO_LARGE')),
        );
    });

    it(Escenario('sin sesión no se ve el mercado', '@mercado'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Cuando('#actor explora el mercado sin haber iniciado sesión', BrowseMarket.all(HttpStatus.Unauthorized)),
            Entonces('la API pide autenticarse', ApiRejects.with('AUTH_TOKEN_INVALID')),
            Y('no recibe instrumentos', Ensure.that(TheResponseStatus.was(), equals(HttpStatus.Unauthorized))),
        );
    });
});
