import { Task, the } from '@serenity-js/core';

import { Paths } from '../../../api/paths';
import { AccountListSchema, type Deposit, DepositSchema } from '../../../api/schemas';
import { ApiCall } from '../../interactions/api';
import { type ExpectedResponse, hasFields, HttpStatus, type StatusCode } from '../../support';
import { ifHappyPath, verifyResponse } from '../common';

/**
 * `MakeDeposit.amount('1000000').in('COP')`. The amount travels as a decimal
 * string, as the contract requires.
 *
 * By default expects 201 and a deposit in that currency. The amount is not part
 * of the default: `"1000000"` is sent and the API responds `"1000000.00"`; amounts
 * are compared with `Amount`. The deposit is saved by `RememberDeposit`.
 */
export const MakeDeposit = {
    amount: (amount: string) => ({
        in: (
            currency: string,
            expectedStatus: StatusCode = HttpStatus.Created,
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
                    .authenticated()
                    .withIdempotencyKey()
                    .expecting(DepositSchema, HttpStatus.Created)
                    .send(),
                ...verifyResponse(expectedStatus, expectedResponse),
            ),
    }),
};

/** `GET /accounts`: to read the balance with `Amount.availableIn(…)`. */
export const ViewBalances = (expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults their balances`,
        ...ApiCall.get(Paths.accounts)
            .authenticated()
            .expecting(AccountListSchema, HttpStatus.OK)
            .send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );
