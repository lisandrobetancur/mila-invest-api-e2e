# Escribir un escenario

Gherkin dentro de `describe`/`it`. **No hay Cucumber ni archivos de features**:
la estructura es la de Playwright Test y las palabras clave son tareas de
Serenity, así que el reporte HTML de Serenity/JS muestra los pasos
Dado/Cuando/Entonces igual que si vinieran de un archivo de Gherkin, pero el código se
navega, se refactoriza y se tipa como código. Es la misma convención que
`mila-invest-e2e`.

## La convención

| Gherkin | En código |
|---|---|
| `Característica:` | `describe(Caracteristica('…'))`, uno por archivo |
| `Regla:` | `describe(Regla('…'))` anidado |
| `Antecedentes:` | una constante con las tareas comunes |
| `Escenario:` | `it(Escenario('…', '@tag'))` |
| `Esquema del escenario:` + `Ejemplos:` | `describe(EsquemaDelEscenario('…'))` + un `for` sobre los ejemplos |
| Tags | argumentos de `Escenario(...)`, filtrables con `--grep` |

Los helpers están en [`src/gherkin/gherkin.ts`](../src/gherkin/gherkin.ts).

`describe`, `it` y los hooks se importan **siempre** de
[`src/fixtures.ts`](../src/fixtures.ts), nunca de `@playwright/test`: es la
extensión que le da al actor sus habilidades de API y de base de datos.

## Un escenario entero

```ts
import { Ensure, equals } from '@serenity-js/assertions';

import { describe, it } from '../../src/fixtures';
import { Caracteristica, Cuando, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import type { Order } from '../../src/api/schemas';
import { Cantidad, type FilaDeOrden, Monto, notas, Saldo, TheResponseBody } from '../../src/screenplay/questions';
import { hasFields } from '../../src/screenplay/support';
import {
    ComprarInstrumento,
    CrearUsuarioDePrueba,
    RecordarLaOrden,
    VerificarLaOrdenEnLaBase,
} from '../../src/screenplay/tasks';

const orden = () => TheResponseBody.was<Order>();

describe(Caracteristica('Comprar acciones a mercado'), () => {
    it(Escenario('la compra descuenta el saldo y queda en la base', '@smoke', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta con saldo', CrearUsuarioDePrueba.conSaldo('8000000', 'COP')),
            Cuando('compra 2 acciones de ISA a mercado', ComprarInstrumento.conId('ISA-CO').cantidad(2), RecordarLaOrden()),
            Entonces(
                'la API responde que la orden quedó ejecutada',
                Ensure.that(orden(), hasFields({ status: 'FILLED', side: 'BUY' })),
                Ensure.that(Monto.de(orden().total), equals(Monto.suma(orden().gross, orden().commission))),
            ),
            Y(
                'la orden quedó registrada en la base',
                Ensure.that(Cantidad.deOrdenes(), equals(1)),
                VerificarLaOrdenEnLaBase(hasFields<FilaDeOrden>({ status: 'FILLED', quantity: '2' })),
            ),
            Y(
                'el saldo bajó por el total más la comisión',
                Ensure.that(Saldo.enLaBase('COP'), equals(Monto.resta('8000000', notas().get('ultimaOrden').total))),
            ),
        );
    });
});
```

`#actor` se reemplaza por el nombre del actor en el reporte: "Dado que Licho
tiene una cuenta con saldo".

Qué hace cada pieza:

- **El `Cuando` lleva la tarea.** `ComprarInstrumento…cantidad(2)` ya verifica
  el 201 y que la orden sea la que se pidió: el escenario no repite el estado.
- **`RecordarLaOrden()`** deja la orden en las notas, porque los pasos de
  abajo la leen (`notas().get('ultimaOrden')`, `VerificarLaOrdenEnLaBase`).
  Las tareas de API no anotan nada por su cuenta.
- **El `Entonces` lleva el contenido propio del escenario**, sobre el cuerpo
  tipado: `hasFields` para valores fijos y `Monto` para los montos.
- **La base se mira con una tarea `Verificar…EnLaBase`** cuando importa la
  fila, o con una pregunta (`Cantidad`, `Saldo`) cuando importa un valor.

## Un error

```ts
Cuando('intenta comprar 2 acciones de ISA', ComprarInstrumento.conId('ISA-CO').cantidad(2, HttpStatus.UnprocessableEntity)),
Entonces('la API rechaza la compra', LaApiRechaza.con('INSUFFICIENT_FUNDS').enElCampo('quantity', 'TOO_LARGE')),
Y('no dejó rastro', Ensure.that(Cantidad.deOrdenes(), equals(0))),
```

La tarea es la misma del camino feliz, con el estado que se espera: sin él,
espera el 201 y el paso falla. `LaApiRechaza` afirma el código, el estado que
le corresponde, el `application/problem+json` y los errores por campo.

## Esquema del escenario

```ts
describe(EsquemaDelEscenario('una cantidad inválida se rechaza'), () => {
    const ejemplos = [
        { cantidad: 0, codigo: 'TOO_SMALL' },
        { cantidad: 1.5, codigo: 'INVALID_FORMAT' },
    ] as const;

    for (const ejemplo of ejemplos) {
        it(Escenario(`la cantidad ${ejemplo.cantidad} da ${ejemplo.codigo}`, '@inversion'), async ({ actorCalled }) => {
            // …
        });
    }
});
```

## Reglas de la casa

**Cada escenario crea su usuario.** El primer `Dado` casi siempre es
`CrearUsuarioDePrueba…` (saldos y posiciones a medida) o `Registrarse.con(…)`.
Nunca operes con la cuenta demo ni con datos de otro escenario: la suite corre
en paralelo contra una sola base.

**Un spec usa solo tareas y preguntas.** Nada de rutas, headers, SQL ni
números de estado (`HttpStatus.Created`, no `201`). Si te falta algo, falta una
tarea o una pregunta. El lint lo impide.

**El estado lo verifica la tarea.** No se escribe un `Ensure` del estado
después de una tarea: su `expectedStatus` ya lo hizo. En un error, se le pasa
el estado esperado.

**La respuesta se lee tipada.** `TheResponseBody.was<Order>()` con
`hasFields({ … })` para valores fijos, o `TheResponseBody.was<Order>().total`
para comparar con la base o con una nota. Nada de rutas de texto
(`'items.0.type'`): el primero de una lista es `List.of(…).first()`.

**Todo lo que cambia estado se verifica en la base.** No alcanza con que la
API responda 201: un `Y('… quedó en la base', …)` con una tarea
`Verificar…EnLaBase` o con `Fila`, `Filas`, `Cantidad`, `Existe` o `Saldo`.

**Lo que un paso posterior necesita, se recuerda.** Después de la tarea, una
`Recordar…` (`RecordarLaOrden`, `RecordarLosTokens`, `RecordarLaSesion`…).
`CrearUsuarioDePrueba` ya recuerda su sesión.

**Los montos, con `Monto`.** Nunca `Number(...)` ni `+`, ni `hasFields`
(`"45.0"` no es `"45.00"`). `Monto.de(orden().total)`,
`Monto.suma(…)`, `Monto.resta(…)`, `Monto.producto(precio, cantidad)` y
`Saldo.enLaBase('COP')` devuelven la forma canónica, así que se comparan con
`equals('45040.00')`.

**Comparar dentro de una misma respuesta.** Los precios cambian minuto a
minuto: afirmá `total = gross + commission` sobre la misma respuesta, o contra
el `total` que devolvió la orden (`notas().get('ultimaOrden').total`), nunca
contra un precio leído antes.

**Lo global, en serie.** Si el escenario necesita mover el reloj, cerrar un
mercado, congelar un precio o hacer `reset`, el archivo se llama
`*.serial.spec.ts` y tiene un `afterEach` con `DevolverElControl(…)`. Corre en
el proyecto `api-serial`, después de todo lo demás.

**Nada de esperas fijas.** La API responde después del commit: lo que dice una
respuesta ya está en la base. No hay esperas fijas ni reintentos en esta suite.

## Tags

| Tag | Para qué |
|---|---|
| `@smoke` | el camino crítico; `npm run test:smoke` |
| `@acceso` `@mercado` `@inversion` `@dinero` `@seguimiento` `@plataforma` | por capacidad |
| `@reloj` `@precios` `@reset` | escenarios seriales, por lo que tocan |

```bash
npm run test:smoke
npx playwright test --grep @inversion
```

## Dónde va cada archivo

`spec/<capacidad>/<característica>.spec.ts`. La carpeta es la capacidad y el
archivo la característica: así sale la jerarquía del reporte (capacidad →
característica → escenario). Si tu escenario no entra en ninguna capacidad
existente, creá la carpeta con su `README.md`.
