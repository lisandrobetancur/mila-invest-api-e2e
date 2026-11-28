import type { z } from 'zod';

import { Esquemas } from '../../screenplay/contract/contract.generated';

/** `POST /auth/register`: el usuario creado y su par de tokens. */
export const RegisterResponseSchema = Esquemas.postAuthRegister;
export type RegisterResponse = z.infer<typeof RegisterResponseSchema>;

/** `POST /auth/login`: el par de tokens. */
export const LoginResponseSchema = Esquemas.postAuthLogin;
export type LoginResponse = z.infer<typeof LoginResponseSchema>;

/** `POST /auth/refresh`: el par de tokens nuevo. */
export const RefreshResponseSchema = Esquemas.postAuthRefresh;
export type RefreshResponse = z.infer<typeof RefreshResponseSchema>;

/** `GET /me`: el perfil del usuario de la sesión. */
export const UserProfileSchema = Esquemas.getMe;
export type UserProfile = z.infer<typeof UserProfileSchema>;
