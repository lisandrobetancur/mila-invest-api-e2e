import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, ActivitySteps, BuySteps } from '../../src/screenplay/steps';

describe(Caracteristica('Ver la actividad'), () => {
    const withOneBuyAndOneDeposit = [
        AccountSteps.withBalance('8000000', 'COP'),
        BuySteps.isFilled('ISA-CO', 2),
        ActivitySteps.hasDeposited('250000', 'COP'),
    ];

    it(Escenario('sin filtros lista todos sus movimientos, los mismos que hay en la base', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor compró ISA y depositó', ...withOneBuyAndOneDeposit),
            Entonces(
                'su actividad debe listar tantos movimientos como transacciones tiene en la base, con el depósito como el más reciente',
                ActivitySteps.listsEveryTransaction('DEPOSIT'),
            ),
        );
    });

    it(Escenario('filtrar por tipo muestra solo ese tipo', '@smoke', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor compró ISA y depositó', ...withOneBuyAndOneDeposit),
            Entonces(
                'su actividad filtrada por comisiones debe mostrar solo la comisión de su compra',
                ActivitySteps.showsOnlyTheLastOrderCommission(),
            ),
            Y('filtrada por compras debe mostrar solo la compra, como en la base', ActivitySteps.showsOnlyType('BUY')),
        );
    });

    it(Escenario('un rango de fechas futuro no trae nada', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor compró ISA y depositó', ...withOneBuyAndOneDeposit),
            Entonces('su actividad desde 2099 debe estar vacía', ActivitySteps.isEmptyFrom('2099-01-01T00:00:00Z')),
        );
    });

    it(Escenario('una fecha mal escrita se rechaza', '@seguimiento'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta', AccountSteps.withoutBalance()),
            Entonces(
                'filtrar su actividad desde "ayer" debe rechazarse por fecha inválida',
                ActivitySteps.isRejectedFor({ from: 'ayer' }, 'VALIDATION_ERROR', { field: 'from', code: 'INVALID_FORMAT' }),
            ),
        );
    });
});
