import type { z } from 'zod';

import { Schemas } from '../../screenplay/contract/contract.generated';

/** `POST /auth/register`: the created user and their token pair. */
export const RegisterResponseSchema = Schemas.postAuthRegister;
export type RegisterResponse = z.infer<typeof RegisterResponseSchema>;

/** `POST /auth/login`: the token pair. */
export const LoginResponseSchema = Schemas.postAuthLogin;
export type LoginResponse = z.infer<typeof LoginResponseSchema>;

/** `POST /auth/refresh`: the new token pair. */
export const RefreshResponseSchema = Schemas.postAuthRefresh;
export type RefreshResponse = z.infer<typeof RefreshResponseSchema>;

/** `GET /me`: the session user's profile. */
export const UserProfileSchema = Schemas.getMe;
export type UserProfile = z.infer<typeof UserProfileSchema>;
