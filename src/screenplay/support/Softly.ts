import type { Ensure } from '@serenity-js/assertions';
import { AssertionError, Interaction, LogicError, PerformActivities } from '@serenity-js/core';

/**
 * Runs every check of a group and reports all the ones that failed, in a single
 * error at the end, instead of stopping at the first one.
 *
 * Use it for independent checks on a response that already passed its gate
 * (the status, which each task verifies). Only a failed `Ensure` (an
 * `AssertionError`) is deferred; any other error, such as a question that
 * cannot be answered, stops the group at once, listing the failures found
 * before it.
 *
 * ```ts
 * Softly.all(
 *     Ensure.that(order().status, equals('FILLED')),
 *     Ensure.that(order().side, equals('BUY')),
 * )
 * ```
 *
 * Each field goes in its own `Ensure`: `hasFields({ status, side })` is a
 * single check and still stops at its first mismatch.
 */
export const Softly = {
    all: (...checks: Ensure<unknown>[]): Interaction => {
        if (checks.length === 0) throw new LogicError('Softly.all needs at least one check');

        return Interaction.where(`#actor checks ${checks.length} values and reports every mismatch`, async (actor) => {
            const failures: AssertionError[] = [];
            const report = (extra = ''): AssertionError => {
                const details = failures.map((failure, index) => `${index + 1}. ${failure.message}`).join('\n\n');
                // The first failure goes as the cause, so the report keeps its expected and actual values.
                return new AssertionError(`${failures.length} of ${checks.length} checks failed:\n\n${details}${extra}`, failures[0]);
            };

            for (const check of checks) {
                try {
                    await actor.abilityTo(PerformActivities).perform(check);
                } catch (error) {
                    if (error instanceof AssertionError) {
                        failures.push(error);
                    } else if (failures.length > 0) {
                        // The failures found so far are the cause worth reading: they are not lost behind the technical error.
                        const reason = error instanceof Error ? error.message : String(error);
                        throw report(`\n\nThe next check could not be evaluated, so the group stopped there: ${reason}`);
                    } else {
                        throw error;
                    }
                }
            }
            if (failures.length > 0) throw report();
        });
    },
};
