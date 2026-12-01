import type { z } from 'zod';

import { AuthResponses } from '../../screenplay/contract/auth.generated';

/** `POST /auth/register`: the created user and their token pair. */
export const RegisterResponseSchema = AuthResponses.postAuthRegister;
export type RegisterResponse = z.infer<typeof RegisterResponseSchema>;

/** `POST /auth/login`: the token pair. */
export const LoginResponseSchema = AuthResponses.postAuthLogin;
export type LoginResponse = z.infer<typeof LoginResponseSchema>;

/** `POST /auth/refresh`: the new token pair. */
export const RefreshResponseSchema = AuthResponses.postAuthRefresh;
export type RefreshResponse = z.infer<typeof RefreshResponseSchema>;

/** `GET /me`: the session user's profile. */
export const UserProfileSchema = AuthResponses.getMe;
export type UserProfile = z.infer<typeof UserProfileSchema>;
