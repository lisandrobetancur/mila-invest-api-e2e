# Arquitectura de la suite

Screenplay con Serenity/JS sobre Playwright Test, con el reporte HTML de
Serenity/JS (`@serenity-js/html-reporter`), que genera la propia corrida. Es
la suite **de API** de MILA Invest: no abre navegadores. La UI la prueba
`mila-invest-e2e`.

La idea de fondo es la misma que en la suite web: un escenario se lee como lo
contaría una persona del negocio, y todo lo que huele a HTTP o a SQL vive lo
más abajo posible.

```
spec  →  tasks  →  interactions / questions  →  api/schemas  →  contract / database
```

Cada flecha es "puede importar". Al revés, nunca. El lint lo hace cumplir en
`spec/` (ver `eslint.config.mjs`).

| Capa | Dónde | Qué sabe | Qué no sabe |
|---|---|---|---|
| **spec** | `spec/<capacidad>/<feature>.spec.ts` | el dominio: registrarse, comprar, depositar | rutas, headers, SQL, números de estado |
| **tasks** | `src/screenplay/tasks/` | pasos del dominio, componibles, que verifican su estado y su contenido | axios, headers, URLs, tablas |
| **interactions** | `src/screenplay/interactions/` | **todo** lo de HTTP: token, `Idempotency-Key`, validación de la forma | el dominio |
| **questions/common** | `src/screenplay/questions/common/` | el estado y el cuerpo de la última respuesta, para cualquier endpoint | el dominio |
| **questions/api** | `src/screenplay/questions/api/` | lo que pide cálculo o transformación: montos, errores, listados, portafolio | el dominio |
| **questions/db** | `src/screenplay/questions/db/` | el **único** SQL de la suite, de lectura, parametrizado | HTTP |
| **support** | `src/screenplay/support/` | `HttpStatus`, `hasFields` y los tipos de las expectativas | el dominio |
| **api/schemas** | `src/api/schemas/` | los contratos de las respuestas con nombre, por dominio, y sus tipos | cómo se generan |
| **contract** | `src/screenplay/contract/contract.generated.ts` | rutas, esquemas zod y tipos, tal cual el OpenAPI | todo lo demás |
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

### `src/screenplay/contract/contract.generated.ts`

**Generado** por `scripts/sync-contract.ts` desde
`mila-invest-api/docs/openapi.json`; no se edita a mano.

- `Endpoints`: método, ruta, parámetros de ruta, si pide token, si exige
  `Idempotency-Key`, estado de éxito y estados posibles de cada operación.
- `Esquemas`: un esquema zod por respuesta exitosa, más `Problem`.
- `Cuerpo<'…'>` y `Consulta<'…'>`: los tipos de cuerpo y query.
- `CodigosDeError` y `CodigosDeCampo`.

`npm run contract:check` corre en CI: si la API cambia una ruta o una forma,
la suite se entera ahí y no a mitad de un escenario.

### `src/screenplay/interactions/Http.ts`

El protocolo. `Http.get(Endpoints.getMe)` y
`Http.post(Endpoints.postOrders, cuerpo)`:

1. arman la ruta desde el contrato (`{ ruta: { id } }`);
2. ponen `Authorization: Bearer …` si la operación lo pide y el actor tiene
   sesión, e `Idempotency-Key` si el contrato la exige;
3. después de responder, **validan la forma**: un éxito contra su esquema y un
   error contra `Problem`. Si la API cambia la forma de una respuesta, falla
   el paso que la pidió, con una línea por campo.

`Http` **no** verifica el estado ni el contenido: eso lo hace cada tarea, con
su `expectedStatus` y su `expectedResponse`.

### `src/api/schemas/`

Los contratos de las respuestas **con nombre**, un archivo por dominio
(`AuthSchemas`, `OrderSchemas`, `PortfolioSchemas`…) más `ApiErrorSchema`.
Ninguno se escribe a mano: cada uno apunta al esquema generado y exporta su
tipo.

```ts
export const OrderSchema = Esquemas.postOrders;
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
  texto: para montos está `Monto`.
- `ExpectedResponse` y `ExpectedRecord`: el tipo de los parámetros
  `expectedResponse` y `expectedRecord` de las tareas.

### `src/screenplay/questions/`

Una pregunta **solo devuelve un valor**. Ninguna afirma: quien afirma es
`Ensure.that(pregunta, expectativa)`.

- `common/TheResponseStatus`: `was()`, el estado de la última respuesta.
- `common/TheResponseBody`: `was<T>()` (el cuerpo, tipado), `parsedAs(schema)`
  (el cuerpo validado contra un esquema, para guardarlo en las notas) y
  `contractViolations(nombre, schema)`.
- `api/Monto`: montos con `Decimal`, nunca `number`. Devuelven la forma
  canónica (`"45040.00"`), así que se comparan con `equals`.
- `api/Errores`: `ErrorDeLaApi.codigo()`, `camposConError()` y el mapa
  código → estado.
- `api/Portafolio`: `posicionEn('ISA-CO')`, `posiciones()`, `resumen()`.
- `api/Respuesta`: `cantidadDeElementos()`, `cantidadEn('points')` y
  `valoresDe('id')`, para los listados.
- `db`: `Fila.delUsuario()`, `Fila.deLaUltimaOrden()`, `Filas.dePosiciones()`,
  `Cantidad.deOrdenes()`, `Existe.laPosicionEn(…)`, `Saldo.enLaBase('COP')`.
  Todas sobre los datos **del actor** (su `usuarioId` en las notas). `Fila`
  exige que la fila exista; `FilaOpcional` devuelve la fila o `null`.

Para leer un campo de la respuesta no se crea una pregunta: se usa el cuerpo
tipado, `TheResponseBody.was<Order>().total`. Cuándo sí conviene crear una
está en el [README](../README.md#cuándo-crear-una-question-específica).

### `src/screenplay/tasks/`

Por capacidad. Los nombres están en español y las descripciones, que son lo
que sale en el reporte, en inglés y con el tag `the`.

**Las tareas de API** (`Registrarse`, `ComprarInstrumento`, `Depositar`,
`ConsultarElPortafolio`, `DetenerElReloj`…) mandan la petición y verifican la
respuesta en dos pasos separados:

1. el **estado**, contra `expectedStatus`. Su default es el del camino feliz;
2. el **contenido**, contra `expectedResponse`, si se pasó. Las tareas cuya
   respuesta refleja lo enviado traen un default.

La misma tarea sirve para el error, pasándole el estado que se espera:

```ts
ComprarInstrumento.conId('ISA-CO').cantidad(2)                                    // 201 y la orden pedida
ComprarInstrumento.conId('ISA-CO').cantidad(2, HttpStatus.UnprocessableEntity)    // 422
```

Un `Dado` que falla, falla ahí: toda tarea verifica su estado.

**Las tareas `Recordar…`** (`RecordarLaSesion`, `RecordarLosTokens`,
`RecordarLaOrden`, `RecordarLaSiguientePagina`…, en `comun.ts`) guardan en las
notas lo que un paso posterior necesita. Las tareas de API no anotan nada.
`CrearUsuarioDePrueba` es la única que compone las dos cosas: crea el usuario
y recuerda su sesión.

**Las tareas `Verificar…EnLaBase`** (`base/base.ts`) siguen el mismo patrón
sobre una fila: primero que exista, después su contenido contra
`expectedRecord`.

`LaApiRechaza.con('INSUFFICIENT_FUNDS').enElCampo('quantity', 'TOO_LARGE')`
afirma un error completo: código, estado, `problem+json` y campos.

Cómo escribir una nueva está en el
[README](../README.md#crear-una-task-nueva).

### Notas

`NotasDeSesion` es lo que un escenario lleva de un paso a otro: el usuario,
sus tokens (como `Secreto`, que sale `******` en los pasos del reporte), la
última orden. `Secreto` no oculta nada en el intercambio HTTP que el reporte
guarda: ver la advertencia del [README](../README.md#no-publicar-reportes-con-tokens-reales).

## Aislamiento y paralelismo

Es la decisión de diseño más importante: todos los escenarios comparten una
base. La regla:

- **Cada escenario crea su propio usuario** (`CrearUsuarioDePrueba`, o
  `Registrarse` con email y documento únicos) y afirma solo sobre sus datos.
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
| leer un valor nuevo de la respuesta | nada: `TheResponseBody.was<T>()` con el tipo de `src/api/schemas/` |
| un cálculo o una transformación sobre la respuesta | `src/screenplay/questions/api/` |
| guardar un dato para un paso posterior | una tarea `Recordar…` en `src/screenplay/tasks/comun.ts` |
| verificar algo nuevo en la base | `src/screenplay/questions/db/` (el SQL va ahí y solo ahí) |
| algo del protocolo HTTP | `src/screenplay/interactions/Http.ts` + una nota en `api-notes.md` |
| rutas o esquemas nuevos de la API | `npm run contract:sync`, y su nombre en `src/api/schemas/` |
| otra base u otro motor | `src/database/` (un adaptador) |
