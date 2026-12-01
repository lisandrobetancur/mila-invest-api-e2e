# mila-invest-api-e2e

Suite end-to-end **de API** de MILA Invest: Playwright Test como runner, el
patrón Screenplay de Serenity/JS, el reporte HTML de Serenity/JS y
verificación en la base de datos. Los escenarios son Gherkin dentro de
`describe`/`it`, sin Cucumber.

## Levantar la API

Desde `mila-invest-api` (por defecto, `../mila-invest-api`):

```bash
DB_HOST_PORT=5433 docker compose up -d --wait
```

La API queda en `http://localhost:8000` y su PostgreSQL en `localhost:5433`.
El `DB_HOST_PORT=5433` importa: en la máquina de trabajo el `5432` es de otro
PostgreSQL, que **no es nuestro** y la suite nunca toca.

## Correr la suite

Node 22 (`.nvmrc`):

```bash
npm ci
```

```bash
npm test
```

| Script | Qué hace |
|---|---|
| `npm test` | toda la suite: el proyecto paralelo y después el serial |
| `npm run test:smoke` | solo `@smoke` |
| `npm run test:serial` | solo los `*.serial.spec.ts` (reloj, precios, reset) |
| `npm run report` | abre el reporte de Serenity/JS (el `index.html` local, sin servidor) |
| `npm run contract:sync` | regenera el contrato desde `../mila-invest-api/docs/openapi.json` |
| `npm run contract:check` | falla si el contrato generado quedó viejo (corre en CI) |
| `npm run lint` · `npm run typecheck` | estático |
| `npm run clean` | borra reportes y resultados |

No hace falta instalar navegadores: la suite no abre ninguno.

Si la API no responde, la corrida se corta antes de empezar con un mensaje
que dice cómo levantarla.

### Configuración

Todo tiene default; un `.env` (ver `.env.example`) lo pisa.

| Variable | Default |
|---|---|
| `BASE_URL` | `http://localhost:8000` |
| `DATABASE_URL` | `postgres://mila:mila@localhost:5433/mila` |
| `MILA_API_PATH` | `../mila-invest-api` |
| `WORKERS` | lo decide Playwright |
| `REPORT_HISTORY` | `5` |

## Estructura de capas

```
spec  →  steps  →  tasks / questions  →  interactions  →  api/schemas  →  contract / database
```

| Capa | Dónde | Qué hace |
|---|---|---|
| **spec** | `spec/<capacidad>/` | los escenarios, en Gherkin: cada paso llama uno o más steps |
| **steps** | `src/screenplay/steps/<capacidad>/` | un resultado de negocio: llama la tarea, las preguntas y hace las verificaciones |
| **tasks** | `src/screenplay/tasks/` | mandan una petición y verifican su estado y su contenido; las `Remember…` guardan notas y las `Verify…InDatabase` miran la base |
| **interactions** | `src/screenplay/interactions/api/` | el protocolo (`ApiCall`): ruta, token, `Idempotency-Key` y validación del contrato, según lo que pide cada task |
| **questions** | `src/screenplay/questions/` | solo devuelven valores: `common` (estado y cuerpo), `api` (montos, errores, listados) y `db` (el único SQL) |
| **support** | `src/screenplay/support/` | `HttpStatus`, `hasFields` y los tipos de las expectativas |
| **api/schemas** | `src/api/schemas/` | los contratos de las respuestas con nombre, por dominio, y sus tipos |
| **paths** | `src/api/paths.ts` | las rutas de la API, escritas a mano |
| **contract** | `src/screenplay/contract/` | esquemas Zod (un archivo por dominio) y tipos **generados** desde el OpenAPI de la API |
| **database** | `src/database/` | la conexión de solo lectura a PostgreSQL |

El detalle está en [`docs/architecture.md`](docs/architecture.md).

## Crear una task nueva

Toda task de API tiene la misma forma: manda la petición y verifica, en dos
pasos separados, el estado y el contenido.

```ts
import { Task, the } from '@serenity-js/core';

import { Paths } from '../../../api/paths';
import { type Deposit, DepositSchema } from '../../../api/schemas';
import { ApiCall } from '../../interactions/api';
import { type ExpectedResponse, hasFields, HttpStatus } from '../../support';
import { ifHappyPath, verifyResponse } from '../common';

export const MakeDeposit = {
    amount: (amount: string) => ({
        in: (
            currency: string,
            expectedStatus: number = HttpStatus.Created,                  // default: the happy-path status
            expectedResponse: ExpectedResponse | undefined = ifHappyPath(
                expectedStatus,
                HttpStatus.Created,
                hasFields<Deposit>({ type: 'DEPOSIT', currency: currency as Deposit['currency'] }),
            ),
        ): Task =>
            Task.where(
                the`#actor deposits ${amount} ${currency}`,
                ...ApiCall.post(Paths.accountDeposits)
                    .withBody({ amount })
                    .withPathParams({ currency })
                    .authenticated()                                    // the actor's session token
                    .withIdempotencyKey()                               // a new UUID
                    .expecting(DepositSchema, HttpStatus.Created)       // the shape of a success
                    .send(),
                ...verifyResponse(expectedStatus, expectedResponse),   // 1. status  2. content
            ),
    }),
};
```

Las reglas:

- **`expectedStatus` siempre es un parámetro con default**, nunca un valor
  fijo. El default es el estado del camino feliz (201 crear, 200 consultar,
  204 sin contenido).
- **`expectedResponse` va aparte**, en su propio `Ensure`. Lleva default solo
  si la respuesta refleja lo que se envió (crear, depositar, ordenar), y ese
  default aplica únicamente cuando se espera el camino feliz. En consultas y
  listados queda opcional y sin default.
- **La misma task sirve para el error.** No se escribe una variante
  `intentar…`:

  ```ts
  MakeDeposit.amount('0').in('COP', HttpStatus.UnprocessableEntity)
  ```

- **Una task de API no guarda notas.** Si un paso posterior necesita un dato
  de la respuesta, lo guarda una task `Remember…` (en `tasks/common.ts`), que
  lee el cuerpo validado contra su esquema:

  ```ts
  export const RememberOrder = (): Task =>
      Task.where(the`#actor remembers the order`, notes().set('lastOrder', TheResponseBody.was(OrderSchema)));
  ```

- **La ruta sale de `Paths`** (`src/api/paths.ts`, escrito a mano). Una task
  no escribe URLs ni headers: le dice a `ApiCall` si va con token
  (`.authenticated()`), si lleva `Idempotency-Key` (`.withIdempotencyKey()`) y
  contra qué schema validar el éxito (`.expecting(…)`).
- **La descripción va en inglés, con el tag `the`** y vocabulario de negocio.
- **Las verificaciones en la base** siguen el mismo patrón, con
  `expectedRecord`: ver `tasks/persistence/persistence.ts`.

## Cuándo crear una Question específica

Una Question **solo devuelve un valor**; quien afirma es
`Ensure.that(question, expectation)`. Para leer la última respuesta no hace
falta crear ninguna:

```ts
Ensure.that(TheResponseBody.was(UserProfileSchema), hasFields({ country: 'MX', base_currency: 'MXN' }))
Ensure.that(TheResponseBody.was(UserProfileSchema).id, equals(Row.ofUser().id))
```

Un listado también se lee así, con tipos: cuántos ítems tiene y qué valores
trae un campo en cada uno.

```ts
Ensure.that(TheResponseBody.was(InstrumentListSchema).items.length, equals(5))
Ensure.that(TheResponseBody.was(InstrumentListSchema).items.as((items) => items.map((item) => item.id)), equals(['ICOLCAP-CO']))
```

**Leer un campo nunca es motivo para crear una Question:** se usa
`TheResponseBody.was(XSchema).campo` en el spec, y una constante arriba del spec
si se repite (`const order = () => TheResponseBody.was(OrderSchema);`).

Se crea una Question propia solo cuando **recuperar el valor tiene
complejidad**:

1. **Busca algo dentro de la respuesta.** `ThePortfolio.positionIn('ISA-CO')`,
   que además falla con un mensaje claro si no lo encuentra.
2. **Transforma la respuesta a otra forma**, por ejemplo para compararla con
   la base. `ThePortfolio.positions()` da `'ISA-CO:3'`, el mismo formato que
   `Rows.ofPositions()`.
3. **Calcula.** `Amount.sum(…)`, `Amount.minus(…)`.
4. **El dato no viene de la última respuesta.** Todo lo de `questions/db`
   (`Row`, `Count`, `Balance`).

Y aun así, solo si **se reutiliza**: una búsqueda o transformación que aparece
en un solo spec va en ese spec, con `.as(…)`. Un método de una Question que
ningún spec usa se borra.

## El reporte

Cada corrida deja `reports/serenity-js/index.html`, autocontenido: se abre
con doble clic (`file://`) o con `npm run report`. Muestra capacidad →
característica → escenario, con los pasos Dado/Cuando/Entonces y, debajo,
cada petición y respuesta.

El reporte acumula las últimas `REPORT_HISTORY` corridas (5 por defecto) para
mostrar tendencias y pruebas inestables. Para ver solo la corrida actual:

```sh
REPORT_HISTORY=1 npm test; npm run report
```

### No publicar reportes con tokens reales

`Secret` (`src/screenplay/notes/Secret.ts`) hace lo que hace `Masked` en
Serenity/JS: oculta un valor en la **descripción de los pasos**, donde sale
como `******`. **No lo oculta en el intercambio HTTP** que el reporte guarda
debajo de cada petición: ahí quedan, en claro, el header
`Authorization: Bearer …`, las contraseñas que viajan en el cuerpo y los
tokens de las respuestas.

Contra la API local son usuarios y tokens descartables. Si la suite corre
contra un ambiente con credenciales reales, el reporte **no se publica ni se
comparte**. El workflow de CI sube `reports/serenity-js` como artefacto: hay
que revisarlo antes de apuntarlo a un ambiente así.

## Documentación

- [`docs/architecture.md`](docs/architecture.md): capas, piezas y la estrategia de aislamiento.
- [`docs/writing-scenarios.md`](docs/writing-scenarios.md): cómo escribir un escenario nuevo.
- [`docs/api-notes.md`](docs/api-notes.md): lo que averiguamos de la API y los pedidos a su equipo.
