import { Ensure, equals } from '@serenity-js/assertions';

import { afterEach, describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { Balance, Count } from '../../src/screenplay/questions';
import { HttpStatus } from '../../src/screenplay/support';
import {
    ApiRejects,
    BuyInstrument,
    CreateTestUser,
    ForceMarket,
    RestoreControl,
    StopClock,
} from '../../src/screenplay/tasks';

// Serial: moves the clock and the market hours, which are global.
describe(Caracteristica('Operar con el mercado cerrado'), () => {
    afterEach(async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(RestoreControl());
    });

    it(Escenario('un sábado no se puede comprar en Colombia', '@inversion', '@reloj'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado(
                'que es sábado y el mercado colombiano respeta su horario',
                StopClock.at('2026-11-21T15:00:00Z'),
                ForceMarket.of('CO').toFollowTradingHours(),
            ),
            Y('#actor tiene saldo', CreateTestUser.withBalance('8000000', 'COP')),
            Cuando('intenta comprar 1 ISA', BuyInstrument.withId('ISA-CO').quantity(1, HttpStatus.UnprocessableEntity)),
            Entonces('la API le dice que el mercado está cerrado', ApiRejects.with('MARKET_CLOSED')),
            Y(
                'no quedó ninguna orden y su saldo sigue intacto',
                Ensure.that(Count.ofOrders(), equals(0)),
                Ensure.that(Balance.inDatabase('COP'), equals('8000000.00')),
            ),
        );
    });
});
