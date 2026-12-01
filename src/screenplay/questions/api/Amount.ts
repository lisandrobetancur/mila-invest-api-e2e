import { type Answerable, type AnswersQuestions, Expectation, Question, type QuestionAdapter } from '@serenity-js/core';
import { LastResponse } from '@serenity-js/rest';
import Decimal from 'decimal.js';

import type { Account } from '../../../api/schemas';

/** An amount as it comes from the API (decimal string) or the database (`NUMERIC` as text). */
export type AmountValue = string | number | Decimal;

/**
 * Canonical form of an amount, using `Decimal` and never `number`: `"45"`,
 * `"45.0"` and `"45.0000"` give `"45.00"`. Significant decimals beyond the
 * second are kept (`"1.2345"` stays `"1.2345"`): a precision difference is not
 * hidden by rounding.
 */
export const canonical = (value: AmountValue): string => {
    const decimal = new Decimal(value);
    return decimal.decimalPlaces() <= 2 ? decimal.toFixed(2) : decimal.toString();
};

const resolve = async (actor: AnswersQuestions, value: Answerable<AmountValue>): Promise<Decimal> =>
    new Decimal(await actor.answer(value));

/**
 * Amounts as questions. All return the canonical form (text), so they can be
 * compared with `equals` regardless of representation:
 *
 * ```ts
 * Ensure.that(Amount.of(TheResponseBody.was(OrderSchema).total), equals('41098.36'))
 * Ensure.that(Balance.inDatabase('COP'), equals(Amount.minus('8000000', notes().get('lastOrder').total)))
 * ```
 */
export const Amount = {
    of: (value: Answerable<AmountValue>): QuestionAdapter<string> =>
        Question.about('the amount', async (actor) => canonical(await resolve(actor, value))),

    sum: (...values: Answerable<AmountValue>[]): QuestionAdapter<string> =>
        Question.about('the sum of the amounts', async (actor) => {
            let total = new Decimal(0);
            for (const value of values) total = total.plus(await resolve(actor, value));
            return canonical(total);
        }),

    minus: (minuend: Answerable<AmountValue>, subtrahend: Answerable<AmountValue>): QuestionAdapter<string> =>
        Question.about('the difference of the amounts', async (actor) =>
            canonical((await resolve(actor, minuend)).minus(await resolve(actor, subtrahend))),
        ),

    /** `price × quantity`, quantized to 2 decimals with banker's rounding, like the API. */
    product: (price: Answerable<AmountValue>, quantity: Answerable<number>): QuestionAdapter<string> =>
        Question.about('the product', async (actor) =>
            canonical(
                (await resolve(actor, price))
                    .times(await actor.answer(quantity))
                    .toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN),
            ),
        ),

    /**
     * The available balance in a currency, according to the last response of
     * `GET /accounts` (see `ViewBalances`).
     */
    availableIn: (currency: string): QuestionAdapter<string> =>
        Question.about(`the available balance in ${currency} according to the API`, async (actor) => {
            const accounts = await actor.answer(LastResponse.body<Account[]>());
            const account = Array.isArray(accounts) ? accounts.find((one) => one.currency === currency) : undefined;
            if (account === undefined) {
                throw new Error(`The last response does not include the ${currency} account: ${JSON.stringify(accounts)}`);
            }
            return canonical(account.available);
        }),
};

/** Amount equality by exact value (`Decimal`), whatever its representation. */
export const isAmount = Expectation.define(
    'isAmount',
    (expected) =>
        `be the amount ${expected instanceof Decimal || typeof expected === 'string' || typeof expected === 'number' ? expected.toString() : 'expected'}`,
    (actual: AmountValue, expected: AmountValue) => new Decimal(actual).equals(new Decimal(expected)),
);
