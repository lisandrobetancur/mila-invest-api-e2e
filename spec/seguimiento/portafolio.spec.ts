import { Ensure, equals } from '@serenity-js/assertions';
import { List, type QuestionAdapter } from '@serenity-js/core';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import type { Portfolio } from '../../src/api/schemas';
import { Filas, Monto, Portafolio, TheResponseBody } from '../../src/screenplay/questions';
import { hasFields } from '../../src/screenplay/support';
import { ConsultarElPortafolio, CrearUsuarioDePrueba } from '../../src/screenplay/tasks';

const portafolio = () => TheResponseBody.was<Portfolio>();
const laPrimeraFila = (): QuestionAdapter<Portfolio['allocation'][number]> =>
    List.of<Portfolio['allocation'][number]>(portafolio().allocation).first();

describe(Caracteristica('Ver el portafolio'), () => {
    it(Escenario('el portafolio muestra posiciones, efectivo y totales coherentes', '@smoke', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado(
                'que #actor tiene 1.000.000 COP, 10 Ecopetrol y 5 Walmex',
                CrearUsuarioDePrueba.conSaldo('1000000', 'COP').yLaPosicion('ECOPETROL-CO', 10).yLaPosicion('WALMEX-MX', 5),
            ),
            Cuando('consulta su portafolio', ConsultarElPortafolio()),
            Entonces(
                've sus dos posiciones y su efectivo en pesos colombianos',
                Ensure.that(portafolio(), hasFields({ base_currency: 'COP' })),
                Ensure.that(Portafolio.posiciones(), equals(['ECOPETROL-CO:10', 'WALMEX-MX:5'])),
                Ensure.that(Monto.de(portafolio().cash_value), equals('1000000.00')),
            ),
            Y(
                'el total es el efectivo más lo invertido',
                Ensure.that(
                    Monto.de(portafolio().total_value),
                    equals(Monto.suma(portafolio().cash_value, portafolio().invested_value)),
                ),
            ),
            Y(
                'el valor de cada posición es su cantidad por el último precio',
                Ensure.that(
                    Monto.de(Portafolio.posicionEn('ECOPETROL-CO').market_value),
                    equals(Monto.producto(Portafolio.posicionEn('ECOPETROL-CO').instrument.last_price, 10)),
                ),
                Ensure.that(
                    Monto.de(Portafolio.posicionEn('WALMEX-MX').market_value),
                    equals(Monto.producto(Portafolio.posicionEn('WALMEX-MX').instrument.last_price, 5)),
                ),
            ),
            Y(
                'la distribución arranca por el efectivo',
                Ensure.that(laPrimeraFila(), hasFields({ type: 'CASH' })),
                Ensure.that(Monto.de(laPrimeraFila().value), equals('1000000.00')),
            ),
            Y('las posiciones son las mismas que hay en la base', Ensure.that(Portafolio.posiciones(), equals(Filas.dePosiciones()))),
        );
    });

    it(Escenario('un usuario nuevo tiene el portafolio vacío', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor acaba de crear su cuenta en Perú', CrearUsuarioDePrueba.sinSaldo('PE')),
            Cuando('consulta su portafolio', ConsultarElPortafolio()),
            Entonces(
                'no tiene posiciones ni valor, en soles',
                Ensure.that(portafolio(), hasFields({ base_currency: 'PEN' })),
                Ensure.that(Portafolio.posiciones(), equals([])),
                Ensure.that(Monto.de(portafolio().total_value), equals('0.00')),
            ),
        );
    });
});
