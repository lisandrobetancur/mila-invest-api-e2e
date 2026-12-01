/**
 * Checks against the API's database, with the same pattern as the API
 * tasks: first that the record **exists**, then its content
 * (`expectedRecord`), in two separate steps.
 *
 * ```ts
 * VerifyUserInDatabase(data)
 * VerifyOrderInDatabase(hasFields<OrderRow>({ status: 'FILLED', quantity: '2' }))
 * ```
 *
 * They all look at **the actor's** data (their `userId` and their `lastOrder` in
 * the notes). The database returns `NUMERIC` and `BIGINT` as text: a quantity
 * is expected as `'2'`, and an amount is compared with `Amount`, not here.
 *
 * The API responds after the commit, so `Ensure.eventually` is not needed.
 */
import { Ensure, isPresent } from '@serenity-js/assertions';
import { type Answerable, Task, the } from '@serenity-js/core';

import { OptionalRow, type UserRow } from '../../questions/db';
import { type ExpectedRecord, hasFields } from '../../support';
import type { SignUpData } from '../setup/data';

/** By default expects the row to reflect the data the user signed up with. */
export const VerifyUserInDatabase = (
    data: SignUpData,
    expectedRecord: ExpectedRecord = hasFields<UserRow>({
        email: data.email,
        full_name: data.full_name,
        country: data.country,
        document_type: data.document_type,
        document_last4: data.document_number.slice(-4),
    }),
): Task =>
    Task.where(
        the`#actor verifies the user ${data.email} was persisted`,
        Ensure.that(OptionalRow.ofUser(), isPresent()),
        Ensure.that(OptionalRow.ofUser(), expectedRecord),
    );

/** The last order saved by `RememberOrder`. */
export const VerifyOrderInDatabase = (expectedRecord: ExpectedRecord): Task =>
    Task.where(
        the`#actor verifies their last order was persisted`,
        Ensure.that(OptionalRow.ofLastOrder(), isPresent()),
        Ensure.that(OptionalRow.ofLastOrder(), expectedRecord),
    );

export const VerifyPositionInDatabase = (instrument: Answerable<string>, expectedRecord: ExpectedRecord): Task =>
    Task.where(
        the`#actor verifies their position in ${instrument} was persisted`,
        Ensure.that(OptionalRow.ofPositionIn(instrument), isPresent()),
        Ensure.that(OptionalRow.ofPositionIn(instrument), expectedRecord),
    );
