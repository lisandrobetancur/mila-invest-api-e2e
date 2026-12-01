import { Task, the } from '@serenity-js/core';

import { Paths } from '../../../api/paths';
import { DashboardSummarySchema, PortfolioSchema, TransactionListSchema } from '../../../api/schemas';
import type { Query } from '../../contract/contract.generated';
import { Http } from '../../interactions/Http';
import { type ExpectedResponse, HttpStatus } from '../../support';
import { verifyResponse } from '../common';

type ActivityFilters = Query<'getTransactions'>;

/** These are queries: no default `expectedResponse`. The totals are saved by `RememberPortfolio`. */
export const ViewPortfolio = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults their portfolio`,
        Http.get(Paths.portfolio, {
            auth: true,
            schema: PortfolioSchema,
            successStatus: HttpStatus.OK,
        }),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

export const ViewActivity = Object.assign(
    (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor consults their activity`,
            Http.get(Paths.transactions, {
                auth: true,
                schema: TransactionListSchema,
                successStatus: HttpStatus.OK,
            }),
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
                Http.get(Paths.transactions, {
                    query: filters,
                    auth: true,
                    schema: TransactionListSchema,
                    successStatus: HttpStatus.OK,
                }),
                ...verifyResponse(expectedStatus, expectedResponse),
            ),
    },
);

export const ViewSummary = (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor consults their home summary`,
        Http.get(Paths.dashboardSummary, {
            auth: true,
            schema: DashboardSummarySchema,
            successStatus: HttpStatus.OK,
        }),
        ...verifyResponse(expectedStatus, expectedResponse),
    );
