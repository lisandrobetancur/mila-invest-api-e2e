import type { z } from 'zod';

import { ProblemSchema } from '../../screenplay/contract/common.generated';

/**
 * The body of every error response (`application/problem+json`): the
 * contract's `Problem`, with `code`, `status`, `detail` and the per-field
 * errors.
 */
export const ApiErrorSchema = ProblemSchema;
export type ApiError = z.infer<typeof ApiErrorSchema>;
