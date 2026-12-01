import { Ensure, equals } from '@serenity-js/assertions';
import { type Activity } from '@serenity-js/core';

import { DepositSchema } from '../../../api/schemas';
import type { ErrorCode } from '../../contract/contract.generated';
import { Amount, Balance, Count, StatusOfErrorCode, TheResponseBody } from '../../questions';
import { hasFields, Softly } from '../../support';
import { ApiRejects, type CurrencyCode, MakeDeposit, ViewBalances } from '../../tasks';
import type { FieldError } from '../shared';

const deposit = () => TheResponseBody.was(DepositSchema);

export const DepositSteps = {
    /**
     * Deposits and checks the API registered it: a deposit in that currency
     * for that amount (compared as an amount, whatever its representation).
     */
    isRegistered: (amount: string, currency: CurrencyCode): Activity[] => [
        MakeDeposit.amount(amount).in(currency),
        Softly.all(
            Ensure.that(deposit().describedAs('the deposit'), hasFields({ type: 'DEPOSIT', currency })),
            Ensure.that(Amount.of(deposit().amount).describedAs('the deposited amount'), equals(Amount.of(amount))),
        ),
    ],

    /** Deposits and checks the API answers exactly that amount, digit by digit, without rounding. */
    keepsExactAmount: (amount: string, currency: string): Activity[] => [
        MakeDeposit.amount(amount).in(currency),
        Ensure.that(deposit(), hasFields({ amount })),
    ],

    /** Deposits and checks the API rejects it with that code (and status), optionally on a field. */
    isRejected: (amount: string, currency: string, code: ErrorCode, fieldError?: FieldError): Activity[] => [
        MakeDeposit.amount(amount).in(currency, StatusOfErrorCode[code]),
        fieldError === undefined
            ? ApiRejects.with(code)
            : ApiRejects.with(code).inField(fieldError.field, fieldError.code),
    ],

    /** Fetches the balances and checks the available balance the API reports. */
    availableBalanceIs: (amount: string, currency: string): Activity[] => [
        ViewBalances(),
        Ensure.that(Amount.availableIn(currency), equals(Amount.of(amount))),
    ],

    /** The database holds the account with that balance and exactly one deposit transaction. */
    isRecordedInDatabase: (amount: string, currency: string): Activity[] => [
        Softly.all(
            Ensure.that(Balance.inDatabase(currency).describedAs(`the ${currency} balance in the database`), equals(Amount.of(amount))),
            Ensure.that(Count.ofTransactions('DEPOSIT').describedAs('the deposit transactions'), equals(1)),
        ),
    ],

    /** The balance in the database is still zero and there are no deposit transactions. */
    leftNoTrace: (currency: string): Activity[] => [
        Softly.all(
            Ensure.that(Balance.inDatabase(currency).describedAs(`the ${currency} balance in the database`), equals('0.00')),
            Ensure.that(Count.ofTransactions('DEPOSIT').describedAs('the deposit transactions'), equals(0)),
        ),
    ],

    /** No deposit transaction was recorded in the database. */
    noneWasRecorded: (): Activity[] => [Ensure.that(Count.ofTransactions('DEPOSIT'), equals(0))],
};
