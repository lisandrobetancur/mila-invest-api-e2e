import type { z } from 'zod';

import { Esquemas } from '../../screenplay/contract/contract.generated';

/** `GET /accounts`: una cuenta por moneda, con sus saldos como string decimal. */
export const AccountListSchema = Esquemas.getAccounts;
export type AccountList = z.infer<typeof AccountListSchema>;

export const AccountSchema = AccountListSchema.element;
export type Account = z.infer<typeof AccountSchema>;

/** `POST /accounts/{currency}/deposits`: la transacción del depósito. */
export const DepositSchema = Esquemas.postAccountsByCurrencyDeposits;
export type Deposit = z.infer<typeof DepositSchema>;
