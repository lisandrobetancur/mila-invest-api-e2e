import { Task, the } from '@serenity-js/core';

import type { Deposit } from '../../../api/schemas';
import { Endpoints } from '../../contract/contract.generated';
import { Http } from '../../interactions/Http';
import { type ExpectedResponse, hasFields, HttpStatus } from '../../support';
import { siEsElCaminoFeliz, verificarLaRespuesta } from '../comun';

/**
 * `Depositar.monto('1000000').en('COP')`. El monto viaja como string decimal,
 * como lo pide el contrato.
 *
 * Por defecto espera 201 y un depósito en esa moneda. El monto no entra en el
 * default: se envía `"1000000"` y la API responde `"1000000.00"`; los montos se
 * comparan con `Monto`. El depósito lo guarda `RecordarElDeposito`.
 */
export const Depositar = {
    monto: (monto: string) => ({
        en: (
            moneda: string,
            expectedStatus: number = HttpStatus.Created,
            expectedResponse: ExpectedResponse | undefined = siEsElCaminoFeliz(
                expectedStatus,
                HttpStatus.Created,
                hasFields<Deposit>({ type: 'DEPOSIT', currency: moneda as Deposit['currency'] }),
            ),
        ): Task =>
            Task.where(
                the`#actor deposits ${monto} ${moneda}`,
                Http.post(Endpoints.postAccountsByCurrencyDeposits, { amount: monto }, { ruta: { currency: moneda } }),
                ...verificarLaRespuesta(expectedStatus, expectedResponse),
            ),
    }),
};

/** `GET /accounts`: para leer el saldo con `Monto.disponibleEn(…)`. */
export const ConsultarLosSaldos = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults their balances`,
        Http.get(Endpoints.getAccounts),
        ...verificarLaRespuesta(expectedStatus, expectedResponse),
    );
