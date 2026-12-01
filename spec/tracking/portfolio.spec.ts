import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, PortfolioSteps } from '../../src/screenplay/steps';

describe(Caracteristica('Ver el portafolio'), () => {
    it(Escenario('el portafolio muestra posiciones, efectivo y totales coherentes', '@smoke', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado(
                'que #actor tiene 1.000.000 COP, 10 Ecopetrol y 5 Walmex',
                AccountSteps.withBalance('1000000', 'COP').andPosition('ECOPETROL-CO', 10).andPosition('WALMEX-MX', 5),
            ),
            Entonces(
                'su portafolio debe mostrar sus dos posiciones y su efectivo en pesos colombianos',
                PortfolioSteps.showsPositionsAndCash('COP', ['ECOPETROL-CO:10', 'WALMEX-MX:5'], '1000000'),
            ),
            Y('el total debe ser el efectivo más lo invertido', PortfolioSteps.totalIsCashPlusInvested()),
            Y(
                'el valor de cada posición debe ser su cantidad por el último precio',
                PortfolioSteps.valuesEachPositionAtItsLastPrice({ 'ECOPETROL-CO': 10, 'WALMEX-MX': 5 }),
            ),
            Y('la distribución debe arrancar por el efectivo', PortfolioSteps.allocationStartsWithCash('1000000')),
            Y('las posiciones deben ser las mismas que hay en la base', PortfolioSteps.matchesTheDatabase()),
        );
    });

    it(Escenario('un usuario nuevo tiene el portafolio vacío', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor acaba de crear su cuenta en Perú', AccountSteps.withoutBalance('PE')),
            Entonces('su portafolio no debe tener posiciones ni valor, en soles', PortfolioSteps.isEmpty('PEN')),
        );
    });
});
