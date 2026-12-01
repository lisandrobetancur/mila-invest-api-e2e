import { Ensure, equals, isGreaterThan } from '@serenity-js/assertions';
import { type Activity, Check } from '@serenity-js/core';
import { LastResponse } from '@serenity-js/rest';

import { ApiErrorSchema } from '../../../api/schemas/ApiErrorSchema';
import { violationsOf } from '../../questions/api/Contract';
import type { ExpectedShape } from './CallSpec';

/**
 * After each call: if the API responded with the expected success status, the
 * body must satisfy the expected schema; if it responded with an error, the
 * body must be a `Problem`.
 */
export const validateShape = (path: string, expected: ExpectedShape | undefined): Activity[] => [
    ...(expected === undefined
        ? []
        : [
              Check.whether(LastResponse.status(), equals(expected.status)).andIfSo(
                  Ensure.that(violationsOf(expected.schema, `the response of ${path}`), equals([])),
              ),
          ]),
    Check.whether(LastResponse.status(), isGreaterThan(399)).andIfSo(
        Ensure.that(violationsOf(ApiErrorSchema, 'Problem'), equals([])),
    ),
];
