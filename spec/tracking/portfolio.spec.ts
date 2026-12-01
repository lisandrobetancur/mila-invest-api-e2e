import { Ensure, equals } from '@serenity-js/assertions';
import { List, type QuestionAdapter } from '@serenity-js/core';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { type Portfolio, PortfolioSchema } from '../../src/api/schemas';
import { Amount, Rows, ThePortfolio, TheResponseBody } from '../../src/screenplay/questions';
import { hasFields } from '../../src/screenplay/support';
import { CreateTestUser, ViewPortfolio } from '../../src/screenplay/tasks';

const portfolio = () => TheResponseBody.was(PortfolioSchema);
const firstAllocationRow = (): QuestionAdapter<Portfolio['allocation'][number]> =>
    List.of<Portfolio['allocation'][number]>(portfolio().allocation).first();

describe(Caracteristica('Ver el portafolio'), () => {
    it(Escenario('el portafolio muestra posiciones, efectivo y totales coherentes', '@smoke', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado(
                'que #actor tiene 1.000.000 COP, 10 Ecopetrol y 5 Walmex',
                CreateTestUser.withBalance('1000000', 'COP').andPosition('ECOPETROL-CO', 10).andPosition('WALMEX-MX', 5),
            ),
            Cuando('consulta su portafolio', ViewPortfolio()),
            Entonces(
                've sus dos posiciones y su efectivo en pesos colombianos',
                Ensure.that(portfolio(), hasFields({ base_currency: 'COP' })),
                Ensure.that(ThePortfolio.positions(), equals(['ECOPETROL-CO:10', 'WALMEX-MX:5'])),
                Ensure.that(Amount.of(portfolio().cash_value), equals('1000000.00')),
            ),
            Y(
                'el total es el efectivo más lo invertido',
                Ensure.that(
                    Amount.of(portfolio().total_value),
                    equals(Amount.sum(portfolio().cash_value, portfolio().invested_value)),
                ),
            ),
            Y(
                'el valor de cada posición es su cantidad por el último precio',
                Ensure.that(
                    Amount.of(ThePortfolio.positionIn('ECOPETROL-CO').market_value),
                    equals(Amount.product(ThePortfolio.positionIn('ECOPETROL-CO').instrument.last_price, 10)),
                ),
                Ensure.that(
                    Amount.of(ThePortfolio.positionIn('WALMEX-MX').market_value),
                    equals(Amount.product(ThePortfolio.positionIn('WALMEX-MX').instrument.last_price, 5)),
                ),
            ),
            Y(
                'la distribución arranca por el efectivo',
                Ensure.that(firstAllocationRow(), hasFields({ type: 'CASH' })),
                Ensure.that(Amount.of(firstAllocationRow().value), equals('1000000.00')),
            ),
            Y('las posiciones son las mismas que hay en la base', Ensure.that(ThePortfolio.positions(), equals(Rows.ofPositions()))),
        );
    });

    it(Escenario('un usuario nuevo tiene el portafolio vacío', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor acaba de crear su cuenta en Perú', CreateTestUser.withoutBalance('PE')),
            Cuando('consulta su portafolio', ViewPortfolio()),
            Entonces(
                'no tiene posiciones ni valor, en soles',
                Ensure.that(portfolio(), hasFields({ base_currency: 'PEN' })),
                Ensure.that(ThePortfolio.positions(), equals([])),
                Ensure.that(Amount.of(portfolio().total_value), equals('0.00')),
            ),
        );
    });
});
