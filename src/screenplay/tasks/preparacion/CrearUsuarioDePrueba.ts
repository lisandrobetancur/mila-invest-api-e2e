import { type PerformsActivities, Task } from '@serenity-js/core';

import { type TestUser, TestUserSchema } from '../../../api/schemas';
import { Endpoints } from '../../contract/contract.generated';
import { Http } from '../../interactions/Http';
import { type ExpectedResponse, hasFields, HttpStatus } from '../../support';
import { RecordarLaSesion, siEsElCaminoFeliz, verificarLaRespuesta } from '../comun';
import { type Moneda, type Pais, unico } from './datos';

interface Posicion {
    instrument_id: string;
    quantity: number;
}

/**
 * Crea el usuario del escenario con `POST /_testing/users`: saldos y
 * posiciones a medida, cargados por el ledger como depósitos y compras sin
 * comisión. Verifica el 201 y que el usuario sea del país pedido, y después
 * `RecordarLaSesion` deja en las notas su id, email, contraseña y tokens.
 *
 * Cada escenario crea el suyo y afirma solo sobre él: es lo que permite
 * correr la suite en paralelo contra una sola base.
 *
 * ```ts
 * CrearUsuarioDePrueba.conSaldo('8000000', 'COP').yLaPosicion('ISA-CO', 5)
 * CrearUsuarioDePrueba.sinSaldo().esperando(HttpStatus.UnprocessableEntity, hasFields({ code: 'VALIDATION_ERROR' }))
 * ```
 */
export class CrearUsuarioDePrueba extends Task {
    static sinSaldo(pais: Pais = 'CO'): CrearUsuarioDePrueba {
        return new CrearUsuarioDePrueba(pais, {}, []);
    }

    static conSaldo(monto: string, moneda: Moneda): CrearUsuarioDePrueba {
        return new CrearUsuarioDePrueba('CO', { [moneda]: monto }, []);
    }

    private constructor(
        private readonly pais: Pais,
        private readonly saldos: Partial<Record<Moneda, string>>,
        private readonly posiciones: readonly Posicion[],
        private readonly expectedStatus: number = HttpStatus.Created,
        private readonly expectedResponse: ExpectedResponse | undefined = siEsElCaminoFeliz(
            expectedStatus,
            HttpStatus.Created,
            hasFields<TestUser>({ user: { country: pais } }),
        ),
    ) {
        super(CrearUsuarioDePrueba.describir(pais, saldos, posiciones));
    }

    yConSaldo(monto: string, moneda: Moneda): CrearUsuarioDePrueba {
        return new CrearUsuarioDePrueba(this.pais, { ...this.saldos, [moneda]: monto }, this.posiciones);
    }

    yLaPosicion(instrumento: string, cantidad: number): CrearUsuarioDePrueba {
        return new CrearUsuarioDePrueba(this.pais, this.saldos, [
            ...this.posiciones,
            { instrument_id: instrumento, quantity: cantidad },
        ]);
    }

    deUnPais(pais: Pais): CrearUsuarioDePrueba {
        return new CrearUsuarioDePrueba(pais, this.saldos, this.posiciones);
    }

    /** Otro estado y otro contenido que los del camino feliz. Va al final de la cadena. */
    esperando(expectedStatus: number, expectedResponse?: ExpectedResponse): CrearUsuarioDePrueba {
        return new CrearUsuarioDePrueba(this.pais, this.saldos, this.posiciones, expectedStatus, expectedResponse);
    }

    override async performAs(actor: PerformsActivities): Promise<void> {
        const password = unico.password();
        await actor.attemptsTo(
            Http.post(Endpoints.postTestingUsers, {
                password,
                full_name: 'Licho Prueba',
                country: this.pais,
                balances: this.saldos,
                positions: [...this.posiciones],
            }),
            ...verificarLaRespuesta(this.expectedStatus, this.expectedResponse),
            ...(this.expectedStatus === HttpStatus.Created ? [RecordarLaSesion(password, TestUserSchema)] : []),
        );
    }

    private static describir(pais: Pais, saldos: Partial<Record<Moneda, string>>, posiciones: readonly Posicion[]): string {
        const partes = [
            ...Object.entries(saldos).map(([moneda, monto]) => `${moneda} ${monto}`),
            ...posiciones.map((posicion) => `${posicion.quantity} ${posicion.instrument_id}`),
        ];
        return `#actor creates their test user in ${pais}${partes.length > 0 ? ` with ${partes.join(', ')}` : ' with no balance'}`;
    }
}
