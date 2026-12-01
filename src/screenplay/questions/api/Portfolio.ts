import { Question, type QuestionAdapter } from '@serenity-js/core';
import { LastResponse } from '@serenity-js/rest';

import { PortfolioSchema, type PortfolioSummary, type Position } from '../../../api/schemas';

const portfolio = () =>
    Question.about('the portfolio in the response', async (actor) =>
        PortfolioSchema.parse(await actor.answer(LastResponse.body())),
    );

/** Questions about the last response of `GET /portfolio`. */
export const ThePortfolio = {
    /** The position in an instrument: `ThePortfolio.positionIn('ISA-CO').quantity`. */
    positionIn: (instrument: string): QuestionAdapter<Position> =>
        Question.about(`the position in ${instrument} of the portfolio`, async (actor) => {
            const position = (await actor.answer(portfolio())).positions.find((one) => one.instrument.id === instrument);
            if (position === undefined) throw new Error(`The portfolio has no position in ${instrument}`);
            return position;
        }),

    /** The positions as `INSTRUMENT:quantity`, in the API's order (by id). */
    positions: (): QuestionAdapter<string[]> =>
        Question.about('the positions of the portfolio', async (actor) =>
            (await actor.answer(portfolio())).positions.map((position) => `${position.instrument.id}:${position.quantity}`),
        ),

    /** The portfolio totals, as the dashboard summary repeats them. */
    summary: (): QuestionAdapter<PortfolioSummary> =>
        Question.about('the portfolio summary', async (actor) => {
            const { base_currency, total_value, cash_value, invested_value, day_change, day_change_pct } =
                await actor.answer(portfolio());
            return { base_currency, total_value, cash_value, invested_value, day_change, day_change_pct };
        }),

    /** The `allocation` rows as `TYPE:value`. */
    allocation: (): QuestionAdapter<string[]> =>
        Question.about('the allocation of the portfolio', async (actor) =>
            (await actor.answer(portfolio())).allocation.map((row) => `${row.type}:${row.value}`),
        ),
};
