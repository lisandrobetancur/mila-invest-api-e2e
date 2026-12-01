import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, ConsistencySteps, LedgerSteps } from '../../src/screenplay/steps';

describe(Caracteristica('La API y la base dicen lo mismo'), () => {
    it(Escenario('después de operar, saldos, órdenes y posiciones coinciden', '@smoke', '@plataforma'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado(
                'que #actor tiene 3.000.000 COP y 5 ISA',
                AccountSteps.withBalance('3000000', 'COP').andPosition('ISA-CO', 5),
            ),
            Y('depositó, vendió 2 ISA y compró 4 Ecopetrol', ConsistencySteps.operated('1000.25', 'COP')),
            Entonces('el saldo de la API debe ser el de la base', ConsistencySteps.balancesMatchDatabase('COP', 'MXN')),
            Y('la última orden de la API debe ser la de la base', ConsistencySteps.lastOrderMatchesDatabase()),
            Y(
                'las posiciones del portafolio deben ser las de la base',
                ConsistencySteps.positionsMatchDatabase(['ECOPETROL-CO:4', 'ISA-CO:3']),
            ),
            Y('el ledger de doble partida debe cuadrar', LedgerSteps.isBalanced()),
        );
    });
});
