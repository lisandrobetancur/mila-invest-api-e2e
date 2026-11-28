import type { z } from 'zod';

import { Esquemas } from '../../screenplay/contract/contract.generated';

/**
 * El cuerpo de toda respuesta de error (`application/problem+json`): el
 * `Problem` del contrato, con `code`, `status`, `detail` y los errores
 * por campo.
 */
export const ApiErrorSchema = Esquemas.Problem;
export type ApiError = z.infer<typeof ApiErrorSchema>;
