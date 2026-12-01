import { Task, the } from '@serenity-js/core';

import { Endpoints, type Query } from '../../contract/contract.generated';
import { Http } from '../../interactions/Http';
import { type ExpectedResponse, HttpStatus } from '../../support';
import { verifyResponse } from '../common';

type ActivityFilters = Query<'getTransactions'>;

/** These are queries: no default `expectedResponse`. The totals are saved by `RememberPortfolio`. */
export const ViewPortfolio = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults their portfolio`,
        Http.get(Endpoints.getPortfolio),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

export const ViewActivity = Object.assign(
    (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor consults their activity`,
            Http.get(Endpoints.getTransactions),
            ...verifyResponse(expectedStatus, expectedResponse),
        ),
    {
        filteredBy: (
            filters: ActivityFilters,
            expectedStatus: number = HttpStatus.OK,
            expectedResponse?: ExpectedResponse,
        ): Task =>
            Task.where(
                the`#actor consults their activity filtered by ${filters}`,
                Http.get(Endpoints.getTransactions, { query: filters }),
                ...verifyResponse(expectedStatus, expectedResponse),
            ),
    },
);

export const ViewSummary = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults their home summary`,
        Http.get(Endpoints.getDashboardSummary),
        ...verifyResponse(expectedStatus, expectedResponse),
    );
