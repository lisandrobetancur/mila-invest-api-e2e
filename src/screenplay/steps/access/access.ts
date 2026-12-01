import { Ensure, equals, includes, not, startsWith } from '@serenity-js/assertions';
import { type Activity } from '@serenity-js/core';

import {
    LoginResponseSchema,
    RefreshResponseSchema,
    type RegisterResponse,
    RegisterResponseSchema,
    type UserProfile,
    UserProfileSchema,
} from '../../../api/schemas';
import type { ErrorCode } from '../../contract/contract.generated';
import { Count, notes, Row, StatusOfErrorCode, TheResponseBody, TheResponseStatus, type UserRow } from '../../questions';
import { hasFields, HttpStatus, Softly } from '../../support';
import {
    ApiRejects,
    NewUser,
    RefreshSession,
    RememberSession,
    RememberTokens,
    SignIn,
    SignOut,
    SignUp,
    type SignUpData,
    VerifyUserInDatabase,
    ViewProfile,
} from '../../tasks';
import type { FieldError } from '../shared';

/** Valid, unique sign-up data for a country: the spec builds it and passes it to the sign-up steps. */
export { NewUser, type SignUpData };

const registration = () => TheResponseBody.was(RegisterResponseSchema);
const profile = () => TheResponseBody.was(UserProfileSchema);

/** The API rejected the last request with that code, and carries those field errors. */
const rejectedWith = (code: ErrorCode, fieldErrors: readonly FieldError[]): ApiRejects =>
    fieldErrors.reduce((rejects, error) => rejects.inField(error.field, error.code), ApiRejects.with(code));

export const SignUpSteps = {
    /**
     * Signs up and checks the account was created: the call (status, schema and
     * content, verified by the task), the user and the tokens it answered.
     * Remembers the session.
     */
    createsAccount: (data: SignUpData): Activity[] => [
        SignUp.with(data),
        RememberSession(data.password),
        Ensure.that(
            registration(),
            hasFields({
                user: { email: data.email, document_last4: data.document_number.slice(-4) },
                tokens: { token_type: 'bearer' },
            }),
        ),
    ],

    /** Signs up and checks the base currency and document type the API assigned for the country. */
    createsAccountWithBaseCurrency: (
        data: SignUpData,
        currency: RegisterResponse['user']['base_currency'],
        documentType: RegisterResponse['user']['document_type'],
    ): Activity[] => [
        SignUp.with(data),
        RememberSession(data.password),
        Ensure.that(registration(), hasFields({ user: { base_currency: currency, document_type: documentType } })),
    ],

    /** Signs up, only as context for a later step (the task verifies its call). */
    alreadyHasAccount: (data: SignUpData): Activity[] => [SignUp.with(data)],

    /** Tries to sign up and checks the API rejects it with that code (and its status), and those field errors. */
    isRejected: (data: SignUpData, code: ErrorCode, ...fieldErrors: FieldError[]): Activity[] => [
        SignUp.with(data, StatusOfErrorCode[code]),
        rejectedWith(code, fieldErrors),
    ],
};

export const UserSteps = {
    /** The user of that sign-up data is in the database, optionally with those values. */
    isRecordedInDatabase: (data: SignUpData, expectedRecord?: Partial<UserRow>): Activity[] => [
        expectedRecord === undefined
            ? VerifyUserInDatabase(data)
            : VerifyUserInDatabase(data, hasFields<UserRow>(expectedRecord)),
    ],

    /** The stored password is an argon2id hash and never contains the password in clear. */
    passwordIsHashed: (password: string): Activity[] => [
        Ensure.that(Row.ofUser().password_hash, startsWith('$argon2id$')),
        Ensure.that(Row.ofUser().password_hash, not(includes(password))),
    ],

    /** How many users the database has with that email. */
    withEmailAre: (email: string, count: number): Activity[] => [
        Ensure.that(Count.ofUsersWithEmail(email), equals(count)),
    ],
};

export const SessionSteps = {
    /** How many active sessions the actor has in the database. */
    activeAre: (count: number): Activity[] => [
        Ensure.that(Count.ofActiveSessions(), equals(count)),
    ],

    /** Signs in with their credentials and checks they get a 15-minute access token and a refresh token. */
    signsInWithTheirCredentials: (): Activity[] => [
        SignIn.withTheirCredentials(),
        RememberTokens(),
        Ensure.that(TheResponseBody.was(LoginResponseSchema), hasFields({ token_type: 'bearer', expires_in: 15 * 60 })),
    ],

    /** Signs in with a wrong password and checks the API rejects the credentials. */
    signInWithWrongPasswordIsRejected: (): Activity[] => [
        SignIn.withWrongPassword(StatusOfErrorCode.AUTH_INVALID_CREDENTIALS),
        ApiRejects.with('AUTH_INVALID_CREDENTIALS'),
    ],

    /** Signs in with an email that has no account and checks the API answers the same error as a wrong password. */
    signInWithUnknownEmailIsRejected: (): Activity[] => [
        SignIn.with(NewUser.from('CO').email, 'Cualquiera-123', StatusOfErrorCode.AUTH_INVALID_CREDENTIALS),
        ApiRejects.with('AUTH_INVALID_CREDENTIALS'),
    ],

    /** Refreshes the session and checks they get a new pair of tokens. Remembers it. */
    refreshes: (): Activity[] => [
        RefreshSession(),
        RememberTokens(),
        Ensure.that(TheResponseBody.was(RefreshResponseSchema), hasFields({ token_type: 'bearer' })),
    ],

    /** Reuses the refresh token already used and checks the API rejects it. */
    previousRefreshIsRejected: (): Activity[] => [
        RefreshSession.withPreviousToken(StatusOfErrorCode.AUTH_REFRESH_INVALID),
        ApiRejects.with('AUTH_REFRESH_INVALID'),
    ],

    /** Refreshes with the current refresh token and checks the API rejects it. */
    currentRefreshIsRejected: (): Activity[] => [
        RefreshSession.withCurrentToken(StatusOfErrorCode.AUTH_REFRESH_INVALID),
        ApiRejects.with('AUTH_REFRESH_INVALID'),
    ],

    /** Signs out and checks the API confirms it without content. */
    signsOut: (): Activity[] => [
        SignOut(),
        Ensure.that(TheResponseStatus.was(), equals(HttpStatus.NoContent)),
    ],
};

export const ProfileSteps = {
    /** Fetches their profile and checks the country and base currency. */
    showsCountryAndCurrency: (country: UserProfile['country'], currency: UserProfile['base_currency']): Activity[] => [
        ViewProfile(),
        Ensure.that(profile(), hasFields({ country, base_currency: currency })),
    ],

    /** Fetches their profile and checks it has the email left in their notes. */
    showsTheirEmail: (): Activity[] => [
        ViewProfile(),
        Ensure.that(profile().email, equals(notes().get('email'))),
    ],

    /** Fetches their profile and checks it matches their row in the database. */
    matchesDatabase: (): Activity[] => [
        ViewProfile(),
        Softly.all(
            Ensure.that(profile().id.describedAs('the profile id'), equals(Row.ofUser().id)),
            Ensure.that(profile().email.describedAs('the profile email'), equals(Row.ofUser().email)),
            Ensure.that(
                profile().document_last4.describedAs('the profile document last 4'),
                equals(Row.ofUser().document_last4),
            ),
        ),
    ],

    /** Asks for their profile without a token and checks the API asks to authenticate. */
    withoutTokenIsRejected: (): Activity[] => [
        ViewProfile.withoutToken(StatusOfErrorCode.AUTH_TOKEN_INVALID),
        ApiRejects.with('AUTH_TOKEN_INVALID'),
    ],

    /** Asks for their profile with that (invalid) token and checks the API rejects it. */
    withInvalidTokenIsRejected: (token: string): Activity[] => [
        ViewProfile.withToken(token, StatusOfErrorCode.AUTH_TOKEN_INVALID),
        ApiRejects.with('AUTH_TOKEN_INVALID'),
    ],

    /** Asks for their profile with their session token and checks the API says it expired. */
    expiredTokenIsRejected: (): Activity[] => [
        ViewProfile(StatusOfErrorCode.AUTH_TOKEN_EXPIRED),
        ApiRejects.with('AUTH_TOKEN_EXPIRED'),
    ],
};
