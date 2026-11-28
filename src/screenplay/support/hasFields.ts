import { and, equals, property } from '@serenity-js/assertions';
import type { Expectation } from '@serenity-js/core';

type DeepPartial<T> = T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PartialOfAny<T> = T extends any ? DeepPartial<T> : never;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Expectativa de **contenido parcial**: cada campo indicado tiene que existir
 * y tener ese valor. Los campos que no se nombran no se miran, y entra en
 * objetos anidados:
 *
 * ```ts
 * Ensure.that(TheResponseBody.was(), hasFields({ status: 'FILLED', instrument: { id: 'ISA-CO' } }))
 * ```
 *
 * No viene en Serenity/JS: está armada con `and`, `property` y `equals`. Los
 * valores se comparan con `equals`, así que un monto se compara como texto
 * (`"45.0"` no es `"45.00"`); para montos está `Monto`. Un arreglo se compara
 * entero.
 */
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return */
export const hasFields = <T>(expected: PartialOfAny<NoInfer<T>>): Expectation<T> =>
    and<T>(
        ...Object.entries(expected as object).map(([key, value]) =>
            (property as any)(key, isPlainObject(value) ? hasFields(value as any) : equals(value)),
        ),
    );
/* eslint-enable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return */
