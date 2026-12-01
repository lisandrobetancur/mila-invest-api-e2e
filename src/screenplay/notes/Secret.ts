import { inspect } from 'node:util';

/**
 * A value that must not reach the report. Serenity/JS prints notes in the
 * step that stores them; a `Secret` shows up as `******` and only `reveal()`
 * returns the value.
 */
export class Secret {
    readonly #value: string;

    constructor(value: string) {
        this.#value = value;
    }

    reveal(): string {
        return this.#value;
    }

    toJSON(): string {
        return '******';
    }

    toString(): string {
        return '******';
    }

    [inspect.custom](): string {
        return '******';
    }
}
