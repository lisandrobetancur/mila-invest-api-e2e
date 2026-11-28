import { Ensure, equals } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario } from '../../src/gherkin/gherkin';
import { Estado, notas, Respuesta } from '../../src/screenplay/questions';
import { HttpStatus } from '../../src/screenplay/support';
import { ComprarInstrumento, ConsultarLaOrden, CrearUsuarioDePrueba, LaApiRechaza, RecordarLaOrden } from '../../src/screenplay/tasks';

describe(Caracteristica('Cada usuario ve solo lo suyo'), () => {
    it(Escenario('la orden de otro usuario responde 404', '@plataforma'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado(
                'que #actor compró ISA',
                CrearUsuarioDePrueba.conSaldo('8000000', 'COP'),
                ComprarInstrumento.conId('ISA-CO').cantidad(1),
                RecordarLaOrden(),
            ),
            Entonces('la orden es suya', ConsultarLaOrden.ultima(), Ensure.that(Respuesta.estado(), equals(Estado.Ok))),
        );
        const ordenDeLicho = await actorCalled('Licho').answer(notas().get('ultimaOrden').id);

        await actorCalled('Lucía').attemptsTo(
            Dado('que #actor tiene su propia cuenta', CrearUsuarioDePrueba.sinSaldo()),
            Cuando('pide la orden de Licho', ConsultarLaOrden.conId(ordenDeLicho, HttpStatus.NotFound)),
            Entonces('la API responde como si no existiera', LaApiRechaza.con('ORDER_NOT_FOUND')),
        );
    });
});
