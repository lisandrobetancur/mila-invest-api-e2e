import { type Answerable, Question, Task, the } from '@serenity-js/core';

import { Paths } from '../../../api/paths';
import { LoginResponseSchema, RefreshResponseSchema, type RegisterResponse, RegisterResponseSchema, UserProfileSchema } from '../../../api/schemas';
import { ApiCall } from '../../interactions/api';
import { notes } from '../../notes/SessionNotes';
import { type ExpectedResponse, hasFields, HttpStatus } from '../../support';
import { ifHappyPath, verifyResponse } from '../common';
import { DemoAccount, type SignUpData } from '../setup/data';

/**
 * Access tasks. They all send their request and verify the response in two
 * steps: the status (`expectedStatus`, by default the happy-path one) and, if
 * requested, the content (`expectedResponse`). The same task covers the error:
 *
 * ```ts
 * SignUp.with(data, HttpStatus.Conflict, hasFields({ code: 'AUTH_EMAIL_TAKEN' }))
 * ```
 *
 * None of them take notes: what comes next (ids, tokens) is saved by
 * `RememberSession`, `RememberTokens` and `RememberProfile`.
 */

const revealed = (key: 'refreshToken' | 'previousRefreshToken' | 'password') =>
    Question.about(`the ${key} of #actor`, async (actor) => (await actor.answer(notes().get(key))).reveal());

export const SignUp = {
    /** By default expects 201 and a response that reflects the data sent. */
    with: (
        data: SignUpData,
        expectedStatus: number = HttpStatus.Created,
        expectedResponse: ExpectedResponse | undefined = ifHappyPath(
            expectedStatus,
            HttpStatus.Created,
            hasFields<RegisterResponse>({
                user: {
                    email: data.email,
                    full_name: data.full_name,
                    country: data.country,
                    document_type: data.document_type as RegisterResponse['user']['document_type'],
                },
            }),
        ),
    ): Task =>
        Task.where(
            the`#actor registers an account as ${data.email} (${data.country}, ${data.document_type})`,
            ApiCall.post(Paths.authRegister)
                .withBody(data)
                .expecting(RegisterResponseSchema, HttpStatus.Created)
                .send(),
            ...verifyResponse(expectedStatus, expectedResponse),
        ),
};

const signIn = (
    description: Answerable<string>,
    email: Answerable<string>,
    password: Answerable<string>,
    expectedStatus: number,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        description,
        ApiCall.post(Paths.authLogin)
            .withBody(Question.fromObject({ email, password }))
            .expecting(LoginResponseSchema, HttpStatus.OK)
            .send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

export const SignIn = {
    with: (email: string, password: string, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        signIn(the`#actor signs in as ${email}`, email, password, expectedStatus, expectedResponse),

    /** With the email and password left in their notes when their user was created. */
    withTheirCredentials: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        signIn(
            the`#actor signs in with their credentials`,
            notes().get('email'),
            revealed('password'),
            expectedStatus,
            expectedResponse,
        ),

    /** With their email and a password that is not theirs. */
    withWrongPassword: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        signIn(
            the`#actor signs in with a wrong password`,
            notes().get('email'),
            'NotThePassword-123',
            expectedStatus,
            expectedResponse,
        ),

    /** The API's seeded account. Only for the serial project (see `DemoAccount`). */
    withDemoAccount: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        signIn(
            the`#actor signs in with the demo account`,
            DemoAccount.email,
            DemoAccount.password,
            expectedStatus,
            expectedResponse,
        ),
};

export const ViewProfile = Object.assign(
    (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor consults their profile`,
            ApiCall.get(Paths.me)
                .authenticated()
                .expecting(UserProfileSchema, HttpStatus.OK)
                .send(),
            ...verifyResponse(expectedStatus, expectedResponse),
        ),
    {
        withoutToken: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            Task.where(
                the`#actor consults their profile without a token`,
                ApiCall.get(Paths.me)
                    .expecting(UserProfileSchema, HttpStatus.OK)
                    .send(),
                ...verifyResponse(expectedStatus, expectedResponse),
            ),
        withToken: (token: string, expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            Task.where(
                the`#actor consults their profile with the token ${token}`,
                ApiCall.get(Paths.me)
                    .authenticatedWith(token)
                    .expecting(UserProfileSchema, HttpStatus.OK)
                    .send(),
                ...verifyResponse(expectedStatus, expectedResponse),
            ),
    },
);

const refresh = (
    description: Answerable<string>,
    key: 'refreshToken' | 'previousRefreshToken',
    expectedStatus: number,
    expectedResponse?: ExpectedResponse,
): Task =>
    Task.where(
        description,
        ApiCall.post(Paths.authRefresh)
            .withBody(Question.fromObject({ refresh_token: revealed(key) }))
            .expecting(RefreshResponseSchema, HttpStatus.OK)
            .send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );

export const RefreshSession = Object.assign(
    /**
     * Before sending it, keeps their refresh token in `previousRefreshToken`, to
     * prove later that it no longer works. The new pair is saved by `RememberTokens`.
     */
    (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
        Task.where(
            the`#actor refreshes their session with the refresh token`,
            notes().set('previousRefreshToken', notes().get('refreshToken')),
            refresh(the`#actor sends their refresh token`, 'refreshToken', expectedStatus, expectedResponse),
        ),
    {
        /** With the refresh token already used in the previous refresh. */
        withPreviousToken: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            refresh(
                the`#actor tries to refresh with the refresh token already used`,
                'previousRefreshToken',
                expectedStatus,
                expectedResponse,
            ),
        /** With the current refresh token in their notes (to prove that the logout invalidated it). */
        withCurrentToken: (expectedStatus: number = HttpStatus.OK, expectedResponse?: ExpectedResponse): Task =>
            refresh(the`#actor tries to refresh with their refresh token`, 'refreshToken', expectedStatus, expectedResponse),
    },
);

export const SignOut = (expectedStatus: number = HttpStatus.NoContent, expectedResponse?: ExpectedResponse): Task =>
    Task.where(
        the`#actor signs out`,
        ApiCall.post(Paths.authLogout)
            .withBody(Question.fromObject({ refresh_token: revealed('refreshToken') }))
            .authenticated()
            .send(),
        ...verifyResponse(expectedStatus, expectedResponse),
    );
