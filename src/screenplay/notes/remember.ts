import {
    type Activity,
    type Answerable,
    type AnswersQuestions,
    Interaction,
    type PerformsActivities,
    TakeNotes,
    Task,
    type UsesAbilities,
} from '@serenity-js/core';

import type { SessionNotes } from './SessionNotes';

type NotesToTake = { readonly [K in keyof SessionNotes]?: Answerable<SessionNotes[K]> };

/**
 * Notes taken out of the report: what a later step needs (ids, tokens, the
 * order) is saved, but the report doesn't show it. A task built with
 * `quietTask` (every Gherkin step is one) runs it without reporting it.
 */
export class QuietNotes extends Interaction {
    constructor(
        description: string,
        private readonly entries: NotesToTake,
    ) {
        super(description);
    }

    override async performAs(actor: UsesAbilities & AnswersQuestions): Promise<void> {
        const notepad = TakeNotes.as<TakeNotes<SessionNotes>>(actor).notepad;
        for (const [key, value] of Object.entries(this.entries) as Array<[keyof SessionNotes, Answerable<unknown>]>) {
            notepad.set(key, (await actor.answer(value)) as SessionNotes[typeof key]);
        }
    }
}

/**
 * Saves those notes, out of the report:
 *
 * ```ts
 * remember('#actor remembers the order', { lastOrder: TheResponseBody.was(OrderSchema) })
 * ```
 */
export const remember = (description: string, entries: NotesToTake): QuietNotes => new QuietNotes(description, entries);

/**
 * Performs one activity: `QuietNotes` directly (not reported), anything else
 * through the actor (reported as usual).
 */
export const performQuietly = async (
    actor: PerformsActivities & UsesAbilities & AnswersQuestions,
    activity: Activity,
): Promise<void> => {
    if (activity instanceof QuietNotes) await activity.performAs(actor);
    else await actor.attemptsTo(activity);
};

class QuietTask extends Task {
    constructor(
        description: string,
        private readonly activities: readonly Activity[],
    ) {
        super(description);
    }

    override async performAs(actor: PerformsActivities & UsesAbilities & AnswersQuestions): Promise<void> {
        for (const activity of this.activities) await performQuietly(actor, activity);
    }
}

/** Like `Task.where`, but the `QuietNotes` among its activities are taken without showing up in the report. */
export const quietTask = (description: string, ...activities: Activity[]): Task => new QuietTask(description, activities);
