import { and, equals, property } from '@serenity-js/assertions';
import type { Expectation } from '@serenity-js/core';

type DeepPartial<T> = T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PartialOfAny<T> = T extends any ? DeepPartial<T> : never;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * **Partial content** expectation: each given field must exist and have that
 * value. Fields that aren't named are ignored, and it descends into nested
 * objects:
 *
 * ```ts
 * Ensure.that(TheResponseBody.was(OrderSchema), hasFields({ status: 'FILLED', instrument: { id: 'ISA-CO' } }))
 * ```
 *
 * It doesn't ship with Serenity/JS: it's built from `and`, `property` and
 * `equals`. Values are compared with `equals`, so an amount is compared as
 * text (`"45.0"` is not `"45.00"`); for amounts there's `Amount`. An array is
 * compared whole.
 */
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return */
export const hasFields = <T>(expected: PartialOfAny<NoInfer<T>>): Expectation<T> =>
    and<T>(
        ...Object.entries(expected as object).map(([key, value]) =>
            (property as any)(key, isPlainObject(value) ? hasFields(value as any) : equals(value)),
        ),
    );
/* eslint-enable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return */
