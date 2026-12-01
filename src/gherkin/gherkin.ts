/**
 * Gherkin inside `describe`/`it`, without Cucumber.
 *
 * Each keyword wraps activities in a `Task` whose name starts with it, so the
 * Serenity/JS HTML report shows the Dado/Cuando/Entonces steps as top-level
 * steps of the scenario.
 *
 * ```ts
 * await actorCalled('Licho').attemptsTo(
 *     Dado('que #actor tiene una cuenta con saldo', CreateTestUser.withBalance('8000000', 'COP')),
 *     Cuando('compra 2 acciones de ISA', BuyInstrument.withId('ISA-CO').quantity(2)),
 *     Entonces('la orden quedó ejecutada', Ensure.that(TheResponseBody.was(OrderSchema), hasFields({ status: 'FILLED' }))),
 * );
 * ```
 *
 * The full convention is in
 * [`docs/writing-scenarios.md`](../../docs/writing-scenarios.md).
 */
import type { Activity, Task } from '@serenity-js/core';

import { quietTask } from '../screenplay/notes/remember';

/**
 * A Gherkin step takes steps (each one a list of activities) or single
 * activities, and lays them all out flat under the step, so the report shows
 * the step, then each task and check, without an extra level per step. The
 * notes the steps take (`remember`) are saved without showing up in the report.
 */
const step =
    (keyword: string) =>
    (description: string, ...activities: Array<Activity | readonly Activity[]>): Task =>
        quietTask(`${keyword} ${description}`, ...activities.flat());

/** The scenario's context. */
export const Dado = step('Dado');

/** The action under test. */
export const Cuando = step('Cuando');

/** The observable outcome. */
export const Entonces = step('Entonces');

/** Chains onto the previous step. */
export const Y = step('Y');

/** Contrasts with the previous step. */
export const Pero = step('Pero');

/** A feature title, for each file's `describe`. */
export const Caracteristica = (title: string): string => `Característica: ${title}`;

/** A rule title, for a nested `describe`. */
export const Regla = (title: string): string => `Regla: ${title}`;

/** A scenario title, with its tags at the end. */
export const Escenario = (title: string, ...tags: string[]): string =>
    [`Escenario: ${title}`, ...tags].join(' ');

/** A scenario outline title, for a nested `describe`. */
export const EsquemaDelEscenario = (title: string): string => `Esquema del escenario: ${title}`;
