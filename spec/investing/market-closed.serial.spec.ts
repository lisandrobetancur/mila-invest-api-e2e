import { afterEach, describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, BalanceSteps, BuySteps, ControlSteps, OrderSteps } from '../../src/screenplay/steps';

// Serial: moves the clock and the market hours, which are global.
describe(Caracteristica('Operar con el mercado cerrado'), () => {
    afterEach(async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(...ControlSteps.restored());
    });

    it(Escenario('un sábado no se puede comprar en Colombia', '@inversion', '@reloj'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado(
                'que es sábado y el mercado colombiano respeta su horario',
                ControlSteps.clockStoppedAt('2026-11-21T15:00:00Z'),
                ControlSteps.marketFollowingTradingHours('CO'),
            ),
            Y('#actor tiene saldo', AccountSteps.withBalance('8000000', 'COP')),
            Entonces('la compra de 1 ISA debe rechazarse porque el mercado está cerrado', BuySteps.isRejected('ISA-CO', 1, 'MARKET_CLOSED')),
            Y(
                'no debe quedar ninguna orden y su saldo debe seguir intacto',
                OrderSteps.noneWasCreated(),
                BalanceSteps.isInDatabase('8000000', 'COP'),
            ),
        );
    });
});
