import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario } from '../../src/gherkin/gherkin';
import { notes } from '../../src/screenplay/questions';
import { HttpStatus } from '../../src/screenplay/support';
import { ApiRejects, BuyInstrument, CreateTestUser, RememberOrder, ViewOrder } from '../../src/screenplay/tasks';

describe(Caracteristica('Cada usuario ve solo lo suyo'), () => {
    it(Escenario('la orden de otro usuario responde 404', '@plataforma'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado(
                'que #actor compró ISA',
                CreateTestUser.withBalance('8000000', 'COP'),
                BuyInstrument.withId('ISA-CO').quantity(1),
                RememberOrder(),
            ),
            Entonces('la orden es suya', ViewOrder.last()),
        );
        const lichosOrder = await actorCalled('Licho').answer(notes().get('lastOrder').id);

        await actorCalled('Lucía').attemptsTo(
            Dado('que #actor tiene su propia cuenta', CreateTestUser.withoutBalance()),
            Cuando('pide la orden de Licho', ViewOrder.withId(lichosOrder, HttpStatus.NotFound)),
            Entonces('la API responde como si no existiera', ApiRejects.with('ORDER_NOT_FOUND')),
        );
    });
});
