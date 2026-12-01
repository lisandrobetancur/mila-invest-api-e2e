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
import { OrderSchema } from '../../src/api/schemas';
import { Amount, Balance, Count, notes, type OrderRow, TheResponseBody } from '../../src/screenplay/questions';
import { hasFields, Softly } from '../../src/screenplay/support';
import {
    BuyInstrument,
    CreateTestUser,
    RememberOrder,
    VerifyOrderInDatabase,
} from '../../src/screenplay/tasks';

const order = () => TheResponseBody.was(OrderSchema);

describe(Caracteristica('Comprar acciones a mercado'), () => {
    it(Escenario('la compra descuenta el saldo y queda en la base', '@smoke', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta con saldo', CreateTestUser.withBalance('8000000', 'COP')),
            Cuando('compra 2 acciones de ISA a mercado', BuyInstrument.withId('ISA-CO').quantity(2), RememberOrder()),
            Entonces(
                'la API responde que la orden quedó ejecutada',
                Softly.all(
                    Ensure.that(order().status, equals('FILLED')),
                    Ensure.that(order().side, equals('BUY')),
                    Ensure.that(Amount.of(order().total), equals(Amount.sum(order().gross, order().commission))),
                ),
            ),
            Y(
                'la orden quedó registrada en la base',
                Ensure.that(Count.ofOrders(), equals(1)),
                VerifyOrderInDatabase(hasFields<OrderRow>({ status: 'FILLED', quantity: '2' })),
            ),
            Y(
                'el saldo bajó por el total más la comisión',
                Ensure.that(Balance.inDatabase('COP'), equals(Amount.minus('8000000', notes().get('lastOrder').total))),
            ),
        );
    });
});
```

`#actor` se reemplaza por el nombre del actor en el reporte: "Dado que Licho
tiene una cuenta con saldo".

Qué hace cada pieza:

- **El `Cuando` lleva la tarea.** `BuyInstrument…quantity(2)` ya verifica
  el 201 y que la orden sea la que se pidió: el escenario no repite el estado.
- **`RememberOrder()`** deja la orden en las notas, porque los pasos de
  abajo la leen (`notes().get('lastOrder')`, `VerifyOrderInDatabase`).
  Las tareas de API no anotan nada por su cuenta.
- **El `Entonces` lleva el contenido propio del escenario**, sobre el cuerpo
  tipado: `hasFields` para valores fijos y `Amount` para los montos.
- **La base se mira con una tarea `Verify…InDatabase`** cuando importa la
  fila, o con una pregunta (`Count`, `Balance`) cuando importa un valor.

## Un error

```ts
Cuando('intenta comprar 2 acciones de ISA', BuyInstrument.withId('ISA-CO').quantity(2, HttpStatus.UnprocessableEntity)),
Entonces('la API rechaza la compra', ApiRejects.with('INSUFFICIENT_FUNDS').inField('quantity', 'TOO_LARGE')),
Y('no dejó rastro', Ensure.that(Count.ofOrders(), equals(0))),
```

La tarea es la misma del camino feliz, con el estado que se espera: sin él,
espera el 201 y el paso falla. `ApiRejects` afirma el código, el estado que
le corresponde, el `application/problem+json` y los errores por campo.

## Esquema del escenario

```ts
describe(EsquemaDelEscenario('una cantidad inválida se rechaza'), () => {
    const examples = [
        { quantity: 0, code: 'TOO_SMALL' },
        { quantity: 1.5, code: 'INVALID_FORMAT' },
    ] as const;

    for (const example of examples) {
        it(Escenario(`la cantidad ${example.quantity} da ${example.code}`, '@inversion'), async ({ actorCalled }) => {
            // …
        });
    }
});
```

## Reglas de la casa

**Cada escenario crea su usuario.** El primer `Dado` casi siempre es
`CreateTestUser…` (saldos y posiciones a medida) o `SignUp.with(…)`.
Nunca operes con la cuenta demo ni con datos de otro escenario: la suite corre
en paralelo contra una sola base.

**Un spec usa solo tareas y preguntas.** Nada de rutas, headers, SQL ni
números de estado (`HttpStatus.Created`, no `201`). Si te falta algo, falta una
tarea o una pregunta. El lint lo impide.

**El estado lo verifica la tarea.** No se escribe un `Ensure` del estado
después de una tarea: su `expectedStatus` ya lo hizo. En un error, se le pasa
el estado esperado.

**La respuesta se lee validada y tipada.** `TheResponseBody.was(OrderSchema)` (falla si el cuerpo no cumple el schema) con
`hasFields({ … })` para valores fijos, o `TheResponseBody.was(OrderSchema).total`
para comparar con la base o con una nota. Nada de rutas de texto
(`'items.0.type'`): el primero de una lista es `List.of(…).first()`.

**Varias verificaciones independientes van en `Softly.all`.** Corre todos los
`Ensure` del grupo y, si fallan varios, los muestra todos en un solo error, en
vez de cortar en el primero. Cada campo va en su propio `Ensure`:
`hasFields({ status, side })` es un solo check y sigue cortando en su primera
diferencia. Un error técnico (una pregunta que no se puede responder) corta el
grupo enseguida.

**Todo lo que cambia estado se verifica en la base.** No alcanza con que la
API responda 201: un `Y('… quedó en la base', …)` con una tarea
`Verify…InDatabase` o con `Row`, `Rows`, `Count`, `Exists` o `Balance`.

**Lo que un paso posterior necesita, se recuerda.** Después de la tarea, una
`Remember…` (`RememberOrder`, `RememberTokens`, `RememberSession`…).
`CreateTestUser` ya recuerda su sesión.

**Los montos, con `Amount`.** Nunca `Number(...)` ni `+`, ni `hasFields`
(`"45.0"` no es `"45.00"`). `Amount.of(order().total)`,
`Amount.sum(…)`, `Amount.minus(…)`, `Amount.product(price, quantity)` y
`Balance.inDatabase('COP')` devuelven la forma canónica, así que se comparan con
`equals('45040.00')`.

**Comparar dentro de una misma respuesta.** Los precios cambian minuto a
minuto: afirmá `total = gross + commission` sobre la misma respuesta, o contra
el `total` que devolvió la orden (`notes().get('lastOrder').total`), nunca
contra un precio leído antes.

**Lo global, en serie.** Si el escenario necesita mover el reloj, cerrar un
mercado, congelar un precio o hacer `reset`, el archivo se llama
`*.serial.spec.ts` y tiene un `afterEach` con `RestoreControl(…)`. Corre en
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
