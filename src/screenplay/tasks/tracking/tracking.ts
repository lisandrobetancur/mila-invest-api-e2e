import { Task, the } from '@serenity-js/core';

import { Paths } from '../../../api/paths';
import { DashboardSummarySchema, PortfolioSchema, TransactionListSchema } from '../../../api/schemas';
import type { Query } from '../../contract/contract.generated';
import { ApiCall } from '../../interactions/api';
import { type ExpectedResponse, HttpStatus, type StatusCode } from '../../support';
import { verifyResponse } from '../common';

type ActivityFilters = Query<'getTransactions'>;

/** These are queries: no default `expectedResponse`. The totals are saved by `RememberPortfolio`. */
export const ViewPortfolio = (expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults their portfolio`,
        ...ApiCall.get(Paths.portfolio)
            .authenticated()
            .expecting(PortfolioSchema, HttpStatus.OK)
            .send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

export const ViewActivity = Object.assign(
    (expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor consults their activity`,
            ...ApiCall.get(Paths.transactions)
                .authenticated()
                .expecting(TransactionListSchema, HttpStatus.OK)
                .send(),
            ...verifyResponse(expectedStatus, expectedResponse),
        ),
    {
        filteredBy: (
            filters: ActivityFilters,
            expectedStatus: StatusCode = HttpStatus.OK,
            expectedResponse?: ExpectedResponse,
        ): Task =>
            Task.where(
                the`#actor consults their activity filtered by ${filters}`,
                ...ApiCall.get(Paths.transactions)
                    .withQueryParams(filters)
                    .authenticated()
                    .expecting(TransactionListSchema, HttpStatus.OK)
                    .send(),
                ...verifyResponse(expectedStatus, expectedResponse),
            ),
    },
);

export const ViewSummary = (expectedStatus: StatusCode = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults their home summary`,
        ...ApiCall.get(Paths.dashboardSummary)
            .authenticated()
            .expecting(DashboardSummarySchema, HttpStatus.OK)
            .send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );
