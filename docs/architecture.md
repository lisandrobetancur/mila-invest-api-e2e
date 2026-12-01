# Arquitectura de la suite

Screenplay con Serenity/JS sobre Playwright Test, con el reporte HTML de
Serenity/JS (`@serenity-js/html-reporter`), que genera la propia corrida. Es
la suite **de API** de MILA Invest: no abre navegadores. La UI la prueba
`mila-invest-e2e`.

La idea de fondo es la misma que en la suite web: un escenario se lee como lo
contaría una persona del negocio, y todo lo que huele a HTTP o a SQL vive lo
más abajo posible.

```
spec  →  steps  →  tasks / questions  →  interactions  →  api/schemas  →  contract / database
```

Cada flecha es "puede importar". Al revés, nunca. El lint lo hace cumplir en
`spec/` (ver `eslint.config.mjs`).

| Capa | Dónde | Qué sabe | Qué no sabe |
|---|---|---|---|
| **spec** | `spec/<capacidad>/<feature>.spec.ts` | el Gherkin de negocio: cada paso llama uno o más steps | tareas, preguntas, aserciones, rutas, SQL |
| **steps** | `src/screenplay/steps/<capacidad>/` | un resultado de negocio: consume (tareas, preguntas) y verifica | el texto del Gherkin |
| **tasks** | `src/screenplay/tasks/` | pasos del dominio, componibles, que verifican su estado y su contenido | axios, headers, URLs, tablas |
| **interactions** | `src/screenplay/interactions/` | **todo** lo de HTTP: token, `Idempotency-Key`, validación de la forma | el dominio |
| **questions/common** | `src/screenplay/questions/common/` | el estado y el cuerpo de la última respuesta, para cualquier endpoint | el dominio |
| **questions/api** | `src/screenplay/questions/api/` | lo que pide cálculo o transformación: montos, errores, listados, portafolio | el dominio |
| **questions/db** | `src/screenplay/questions/db/` | el **único** SQL de la suite, de lectura, parametrizado | HTTP |
| **support** | `src/screenplay/support/` | `HttpStatus`, `hasFields` y los tipos de las expectativas | el dominio |
| **api/schemas** | `src/api/schemas/` | los contratos de las respuestas con nombre, por dominio, y sus tipos | cómo se generan |
| **paths** | `src/api/paths.ts` | las rutas de la API, escritas a mano | qué pide cada ruta |
| **contract** | `src/screenplay/contract/*.generated.ts` | esquemas zod (un archivo por dominio) y tipos, tal cual el OpenAPI | todo lo demás |
| **database** | `src/database/` | cómo abrir y cerrar una conexión, por adaptador | qué se consulta |

## Las piezas

### `src/config/env.ts`

El **único** lugar que lee `process.env` (hay una regla de lint). `BASE_URL`,
`DATABASE_URL`, `MILA_API_PATH`, `WORKERS`, `REPORT_HISTORY` y los timeouts.

### `src/fixtures.ts`

La única extensión del `test` de `@serenity-js/playwright-test`:

- `databases`: fixture de **worker**, un cliente por base y por worker, que se
  cierra en el teardown.
- `axios`: con `baseURL`, parseo **lossless** del JSON y
  `validateStatus: () => true` (los estados los verifican las tareas, no axios).
- `actors`: un cast **solo de API**. Cada actor puede `CallAnApi`,
  `QueryDatabase` y `TakeNotes`.
- `browser`: un sustituto. Serenity/JS pide el navegador del worker solo para
  poner su versión en el reporte; sin el sustituto lanzaría un Chromium por
  worker. Esta suite no necesita `playwright install`.

### `src/database/`

`SqlClient` es el contrato (`query`, `close`, parámetros `$1, $2…`) y
`adapters/PostgresSqlClient` lo implementa sobre un pool de `pg` con la sesión
en **solo lectura**. Otro motor = otro adaptador, nombrado en
`database/index.ts`.

### `src/screenplay/contract/`

**Generado** por `scripts/sync-contract.ts` desde
`mila-invest-api/docs/openapi.json`; no se edita a mano. Un archivo por
dominio, para que ninguno crezca con toda la API:

| Archivo | Qué tiene |
|---|---|
| `auth`, `account`, `order`, `portfolio`, `market`, `platform` `.generated.ts` | `<Dominio>Responses`: un esquema zod por respuesta exitosa de las operaciones de ese dominio |
| `common.generated.ts` | `ProblemSchema` (el cuerpo de todo error), `ErrorCodes` y `FieldErrorCodes` |
| `requests.generated.ts` | `RequestBody<'…'>` y `Query<'…'>`: los tipos de cuerpo y query |
| `contract.generated.ts` | reexporta todo, más `Schemas` (cada esquema por nombre de operación) |

El dominio de cada operación sale del primer segmento de su ruta (`DOMAINS` en
el script). Una ruta con un segmento nuevo hace fallar el sync hasta que se lo
asigna a un dominio.

`npm run contract:check` corre en CI: si la API cambia una forma, la suite se
entera ahí y no a mitad de un escenario. Las rutas no se generan: viven en
`src/api/paths.ts`, y un cambio de ruta se descubre cuando falla el escenario.

### `src/screenplay/interactions/api/`

El protocolo. `ApiCall` recibe una ruta de `Paths` y, con métodos encadenados,
lo que esa ruta necesita:

```ts
ApiCall.post(Paths.orders)
    .withBody(body)
    .authenticated()
    .withIdempotencyKey()
    .expecting(OrderSchema, HttpStatus.Created)
    .send()
```

| Archivo | Qué hace |
|---|---|
| `ApiCall.ts` | el builder (`get`, `post`, `put`, `patch`, `delete` y los `with…()`) y `send()` |
| `CallSpec.ts` | los tipos: la llamada descrita, y los nombres entre llaves de una ruta |
| `request.ts` | arma la ruta y los headers |
| `shape.ts` | valida la forma de la respuesta |

1. arma la ruta con `.withPathParams({ id })`: el tipo solo acepta los nombres
   entre llaves de esa ruta, y falla si falta uno o si sobra uno;
2. pone `Content-Type` solo si hay cuerpo, `Authorization: Bearer …` si la
   task pide `.authenticated()` y el actor tiene sesión (o el token de
   `.authenticatedWith(…)`, tal cual), e `Idempotency-Key` si la task pide
   `.withIdempotencyKey()`;
3. después de responder, **valida la forma** con un solo `Ensure`: un éxito
   (el estado de `.expecting`) contra su schema, y todo error contra `Problem`. Si la API
   cambia la forma de una respuesta, falla el paso que la pidió, con una línea
   por campo.

`send()` devuelve una **lista** (el envío y la validación), que la tarea
esparce (`...ApiCall.post(…)…send()`): así el reporte no agrega un nivel por la
llamada.

Es **inmutable**: cada método devuelve un `ApiCall` nuevo, así que una llamada
guardada en una constante se puede reutilizar sin que los cambios se filtren.

`ApiCall` **no** verifica el estado ni el contenido: eso lo hace cada tarea, con
su `expectedStatus` y su `expectedResponse`.

### `src/api/schemas/`

Los contratos de las respuestas **con nombre**, un archivo por dominio
(`AuthSchemas`, `OrderSchemas`, `PortfolioSchemas`…) más `ApiErrorSchema`.
Ninguno se escribe a mano: cada uno apunta al esquema generado de su dominio y
exporta su tipo.

```ts
export const OrderSchema = OrderResponses.postOrders;
export type Order = z.infer<typeof OrderSchema>;
```

El contrato generado sigue siendo la única fuente de verdad. Los esquemas son
estrictos (`z.strictObject`): un campo nuevo en la API hace fallar el paso.

### `src/screenplay/support/`

- `HttpStatus`: los estados con nombre (`HttpStatus.Created`,
  `HttpStatus.UnprocessableEntity`). Nadie escribe un número.
- `hasFields({ … })`: una expectativa de **contenido parcial**. Cada campo
  nombrado tiene que existir y tener ese valor; entra en objetos anidados y
  no mira lo demás. Compara con `equals`, así que un monto se compara como
  texto: para montos está `Amount`.
- `ExpectedResponse` y `ExpectedRecord`: el tipo de los parámetros
  `expectedResponse` y `expectedRecord` de las tareas.

### `src/screenplay/questions/`

Una pregunta **solo devuelve un valor**. Ninguna afirma: quien afirma es
`Ensure.that(question, expectation)`.

- `common/TheResponseStatus`: `was()`, el estado de la última respuesta.
- `common/TheResponseBody`: `was(schema)` (el cuerpo validado y tipado con un
  esquema de Zod; falla si no lo cumple, y sirve para afirmar, leer un campo o
  guardarlo en las notas) y `contractViolations(name, schema)`.
- `api/Amount`: montos con `Decimal`, nunca `number`. Devuelven la forma
  canónica (`"45040.00"`), así que se comparan con `equals`.
- `api/Errors`: `TheApiError.code()`, `fieldErrors()` y el mapa
  código → estado.
- `api/Portfolio`: `ThePortfolio.positionIn('ISA-CO')`, `positions()`, `summary()`.
- `db`: `Row.ofUser()`, `Row.ofLastOrder()`, `Rows.ofPositions()`,
  `Count.ofOrders()`, `Exists.positionIn(…)`, `Balance.inDatabase('COP')`.
  Todas sobre los datos **del actor** (su `userId` en las notas). `Row`
  exige que la fila exista; `OptionalRow` devuelve la fila o `null`.

Para leer un campo de la respuesta no se crea una pregunta: se usa el cuerpo
tipado, `TheResponseBody.was(OrderSchema).total`. Un listado, igual:
`.items.length` para contar y `.items.as((items) => items.map(…))` para los
valores de un campo. Cuándo sí conviene crear una
está en el [README](../README.md#cuándo-crear-una-question-específica).

### `src/screenplay/tasks/`

Por capacidad. Los nombres están en inglés, como todo el código, y las
descripciones, que son lo que sale en el reporte, también, con el tag `the`.
Solo el Gherkin del spec va en español.

**Las tareas de API** (`SignUp`, `BuyInstrument`, `MakeDeposit`,
`ViewPortfolio`, `StopClock`…) mandan la petición y verifican la
respuesta en dos pasos separados:

1. el **estado**, contra `expectedStatus`. Su default es el del camino feliz;
2. el **contenido**, contra `expectedResponse`, si se pasó. Las tareas cuya
   respuesta refleja lo enviado traen un default.

La misma tarea sirve para el error, pasándole el estado que se espera:

```ts
BuyInstrument.withId('ISA-CO').quantity(2)                                    // 201 and the requested order
BuyInstrument.withId('ISA-CO').quantity(2, HttpStatus.UnprocessableEntity)    // 422
```

Un `Dado` que falla, falla ahí: toda tarea verifica su estado.

**Las tareas `Remember…`** (`RememberSession`, `RememberTokens`,
`RememberOrder`, `RememberNextPage`…, en `common.ts`) guardan en las
notas lo que un paso posterior necesita. Las tareas de API no anotan nada.
`CreateTestUser` es la única que compone las dos cosas: crea el usuario
y recuerda su sesión.

**Las tareas `Verify…InDatabase`** (`persistence/persistence.ts`) siguen el mismo patrón
sobre una fila: primero que exista, después su contenido contra
`expectedRecord`.

`ApiRejects.with('INSUFFICIENT_FUNDS').inField('quantity', 'TOO_LARGE')`
afirma un error completo: código, estado, `problem+json` y campos.

Cómo escribir una nueva está en el
[README](../README.md#crear-una-task-nueva).

### Notas

`SessionNotes` es lo que un escenario lleva de un paso a otro: el usuario,
sus tokens (como `Secret`, que sale `******` en los pasos del reporte), la
última orden. `Secret` no oculta nada en el intercambio HTTP que el reporte
guarda: ver la advertencia del [README](../README.md#no-publicar-reportes-con-tokens-reales).

## Aislamiento y paralelismo

Es la decisión de diseño más importante: todos los escenarios comparten una
base. La regla:

- **Cada escenario crea su propio usuario** (`CreateTestUser`, o
  `SignUp` con email y documento únicos) y afirma solo sobre sus datos.
  Así el proyecto `api` corre en paralelo y en cualquier orden.
- Lo que toca **estado global** (reloj, mercado, precios, `reset`) va en
  `*.serial.spec.ts`. El proyecto `api-serial` los corre con un worker y
  **después** del paralelo, y cada spec devuelve el control en su `afterEach`.

El detalle de por qué es posible está en
[`api-notes.md`](./api-notes.md#2-aislamiento-y-paralelismo).

## Cómo crece

| Si querés… | Tocá… |
|---|---|
| un escenario nuevo | solo `spec/` (y si falta un paso, una tarea) |
| un paso de dominio nuevo | `src/screenplay/tasks/<capacidad>/` |
| leer un valor nuevo de la respuesta | nada: `TheResponseBody.was(XSchema)` con el schema de `src/api/schemas/` |
| un cálculo o una transformación sobre la respuesta | `src/screenplay/questions/api/` |
| guardar un dato para un paso posterior | una tarea `Remember…` en `src/screenplay/tasks/common.ts` |
| verificar algo nuevo en la base | `src/screenplay/questions/db/` (el SQL va ahí y solo ahí) |
| algo del protocolo HTTP | `src/screenplay/interactions/api/` + una nota en `api-notes.md` |
| una ruta nueva de la API | `src/api/paths.ts` |
| esquemas nuevos de la API | `npm run contract:sync`, y su nombre en `src/api/schemas/` |
| otra base u otro motor | `src/database/` (un adaptador) |
