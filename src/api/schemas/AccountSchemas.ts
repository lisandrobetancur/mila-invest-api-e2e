import type { z } from 'zod';

import { Schemas } from '../../screenplay/contract/contract.generated';

/** `GET /accounts`: one account per currency, with its balances as decimal strings. */
export const AccountListSchema = Schemas.getAccounts;
export type AccountList = z.infer<typeof AccountListSchema>;

export const AccountSchema = AccountListSchema.element;
export type Account = z.infer<typeof AccountSchema>;

/** `POST /accounts/{currency}/deposits`: the deposit transaction. */
export const DepositSchema = Schemas.postAccountsByCurrencyDeposits;
export type Deposit = z.infer<typeof DepositSchema>;
