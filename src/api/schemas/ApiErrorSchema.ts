import type { z } from 'zod';

import { Schemas } from '../../screenplay/contract/contract.generated';

/**
 * The body of every error response (`application/problem+json`): the
 * contract's `Problem`, with `code`, `status`, `detail` and the per-field
 * errors.
 */
export const ApiErrorSchema = Schemas.Problem;
export type ApiError = z.infer<typeof ApiErrorSchema>;
