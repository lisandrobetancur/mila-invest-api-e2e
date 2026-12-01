import { LastResponse } from '@serenity-js/rest';

/**
 * The status of the last response, for any code. Only returns the value: the
 * assertion is `Ensure.that(TheResponseStatus.was(), equals(HttpStatus.Created))`.
 */
export class TheResponseStatus {
    static was = () => LastResponse.status().describedAs('the response status code');
}
