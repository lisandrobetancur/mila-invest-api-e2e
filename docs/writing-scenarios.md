# Escribir un escenario

Gherkin dentro de `describe`/`it`. **No hay Cucumber ni archivos de features**:
la estructura es la de Playwright Test y las palabras clave son tareas de
Serenity que llaman steps, así que el reporte HTML de Serenity/JS muestra los pasos
Dado/Entonces igual que si vinieran de un archivo de Gherkin, pero el código se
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

## La jerarquía

```
paso Gherkin (spec, en español)  →  uno o más steps  →  tasks + questions + aserciones
```

- **El paso Gherkin** (`Dado`, `Entonces`, `Y`, `Pero`) solo lleva el texto de
  negocio y llama uno o más steps. No llama tareas, preguntas ni `Ensure`.
- **El step** ([`src/screenplay/steps/`](../src/screenplay/steps)), por
  capacidad, consume lo que haga falta (una tarea que llama la API, una
  pregunta a la base) **y** hace las verificaciones de un resultado de
  negocio. Va en inglés, con el tag `the`, agrupado en objetos `<Algo>Steps`.
- **La tarea** llama el endpoint y ya verifica el estado, el schema y el
  contenido que refleja lo pedido.

**Cada paso consume y verifica.** No hay un `Cuando` que solo llama la API y un
`Entonces` que solo afirma sobre lo que dejó: el consumo y sus verificaciones
van en el mismo paso, redactado como resultado de negocio ("la compra … debe
quedar ejecutada"). Así, en el reporte, el paso muestra la llamada y todo lo
que se validó sobre ella.

## Un escenario entero

```ts
import { describe, it } from '../../src/fixtures';
import { Caracteristica, Dado, Entonces, Escenario, Y } from '../../src/gherkin/gherkin';
import { AccountSteps, BalanceSteps, BuySteps, OrderSteps } from '../../src/screenplay/steps';

describe(Caracteristica('Comprar acciones a mercado'), () => {
    it(Escenario('la compra descuenta el saldo y queda en la base', '@smoke', '@inversion'), async ({ actorCalled }) => {
        await actorCalled('Licho').attemptsTo(
            Dado('que #actor tiene una cuenta con 8.000.000 COP', AccountSteps.withBalance('8000000', 'COP')),
            Entonces('la compra de 2 acciones de ISA a mercado debe quedar ejecutada', BuySteps.isFilled('ISA-CO', 2)),
            Y('la orden debe quedar registrada en la base', OrderSteps.isRecordedInDatabase(2)),
            Y('el saldo debe bajar por el total', BalanceSteps.droppedByLastOrderTotal('8000000', 'COP')),
        );
    });
});
```

`#actor` se reemplaza por el nombre del actor en el reporte: "Dado que Licho
tiene una cuenta con 8.000.000 COP".

Y el step que llama el `Entonces`
([`steps/investing/investing.ts`](../src/screenplay/steps/investing/investing.ts)):

```ts
isFilled: (instrument: string, quantity: number): Activity[] => [
    BuyInstrument.withId(instrument).quantity(quantity),   // call + status + schema + requested content
    RememberOrder(),                                        // the next steps read the order
    Softly.all(                                             // the business rule
        Ensure.that(order().status.describedAs('the order status'), equals('FILLED')),
        Ensure.that(order().side.describedAs('the order side'), equals('BUY')),
        Ensure.that(
            Amount.of(order().total).describedAs('the order total'),
            equals(Amount.sum(order().gross, order().commission).describedAs('the gross plus the commission')),
        ),
    ),
],
```

**El reporte tiene 3 niveles como máximo:** el paso Gherkin, la tarea y sus
verificaciones. Por eso un step devuelve una **lista** de actividades, no una
tarea: el paso Gherkin la despliega directo debajo de él, sin un nivel extra.
Lo mismo `ApiCall.send()`, que se esparce en la tarea
(`...ApiCall.post(…)…send()`), y la validación del contrato, que es un solo
`Ensure`.

```
Entonces la compra de 2 acciones de ISA a mercado debe quedar ejecutada      ← paso Gherkin
  Licho buys 2 of "ISA-CO" at market                                         ← tarea
    ✓ Licho sends a POST request to '/api/v1/orders'                         ← llamada
    ✓ the contract violations in the response of /api/v1/orders equal [ ]    ← schema
    ✓ the response status code does equal 201                                ← estado
    ✓ the response body does have property instrument_id …                   ← contenido
  ✓ the order status does equal "FILLED"                                     ← regla de negocio
```

Una tarea que necesita lo que hace otra tarea la esparce (`...sessionNotes(…)`)
en lugar de anidarla.

## Un error

```ts
Entonces(
    'la compra de 2 acciones de ISA debe rechazarse por saldo insuficiente',
    BuySteps.isRejected('ISA-CO', 2, 'INSUFFICIENT_FUNDS', { field: 'quantity', code: 'TOO_LARGE' }),
),
Y('no debe crearse ninguna orden', OrderSteps.noneWasCreated()),
```

El step llama la misma tarea del camino feliz con el estado que corresponde al
código de error (`INSUFFICIENT_FUNDS` → 422) y verifica el rechazo con
`ApiRejects`: el código, el estado, el `application/problem+json` y los
errores por campo.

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
`AccountSteps.withBalance(…)` o `AccountSteps.withoutBalance(…)` (con
`.andPosition(…)` para posiciones a medida).
Nunca operes con la cuenta demo ni con datos de otro escenario: la suite corre
en paralelo contra una sola base.

**Un spec usa solo steps.** Nada de tareas, preguntas, `Ensure`, rutas,
headers, SQL ni números de estado. Si te falta algo, falta un step (y, si hace
falta, una tarea o una pregunta debajo).

**El estado lo verifica la tarea.** Un step no escribe un `Ensure` del estado
después de una tarea: su `expectedStatus` ya lo hizo. En un error, se le pasa
el estado esperado.

**Un step, un resultado de negocio.** Si dos pasos Gherkin necesitan lo mismo,
reutilizan el step. Si un paso necesita dos resultados, llama dos steps.

**La respuesta se lee validada y tipada.** `TheResponseBody.was(OrderSchema)` (falla si el cuerpo no cumple el schema) con
`hasFields({ … })` para valores fijos, o `TheResponseBody.was(OrderSchema).total`
para comparar con la base o con una nota. Nada de rutas de texto
(`'items.0.type'`): el primero de una lista es `List.of(…).first()`.

**Varias verificaciones independientes van en `Softly.all`, con nombre.** Corre
todos los `Ensure` del grupo y, si fallan varios, los muestra todos en un solo
error, en vez de cortar en el primero. Cada pregunta lleva
`.describedAs('the order status')`: sin eso, el reporte dice
`"FILLED" does equal "FILLED"` sin decir qué campo era. Cada campo va en su propio `Ensure`:
`hasFields({ status, side })` es un solo check y sigue cortando en su primera
diferencia. Un error técnico (una pregunta que no se puede responder) corta el
grupo enseguida.

**Todo lo que cambia estado se verifica en la base.** No alcanza con que la
API responda 201: un `Y('… debe quedar en la base', …)` con un step que use
una tarea `Verify…InDatabase` o `Row`, `Rows`, `Count`, `Exists` o `Balance`.

**Lo que un paso posterior necesita, se recuerda, fuera del reporte.** Después
de la tarea, una `Remember…` (`RememberOrder`, `RememberTokens`,
`RememberSession`…). `CreateTestUser` ya recuerda su sesión. Son `QuietNotes`
([`notes/remember.ts`](../src/screenplay/notes/remember.ts)): el paso Gherkin
las guarda sin mostrarlas en el reporte. Una tarea que recuerda algo como
parte de su trabajo usa `quietTask(…)` en lugar de `Task.where(…)`, o las
ejecuta directo (`RememberSession(…).performAs(actor)`). Para guardar una nota
nueva: `remember('#actor remembers …', { clave: pregunta })`, nunca
`notes().set(…)`, que sí aparece en el reporte.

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
`*.serial.spec.ts` y tiene un `afterEach` con `ControlSteps.restored(…)`. Corre en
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
