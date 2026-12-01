import type { FieldErrorCode } from '../contract/contract.generated';

/** An error a field of the request carries in the `Problem`: `{ field: 'quantity', code: 'TOO_LARGE' }`. */
export interface FieldError {
    readonly field: string;
    readonly code: FieldErrorCode;
}
