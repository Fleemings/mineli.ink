import { z } from 'zod';
import { ERROR_MESSAGES } from '../constants';
import { VALIDATION_ERROR_CODES } from '@mineli-ink/shared';

export const phoneNumberSchema = z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/, ERROR_MESSAGES.PHONE_NUMBER_INVALID);

export const passwordSchema = z
    .string({ error: ERROR_MESSAGES.PASSWORD_REQUIRED })
    .refine((value) => Array.from(value).length >= 12, { message: ERROR_MESSAGES.PASSWORD_MIN_LENGTH, params: { validationCode: VALIDATION_ERROR_CODES.PASSWORD_MIN_LENGTH } })
    .refine((value) => /\p{Lu}/u.test(value), { message: ERROR_MESSAGES.PASSWORD_UPPERCASE, params: { validationCode: VALIDATION_ERROR_CODES.PASSWORD_UPPERCASE } })
    .refine((value) => /\p{Nd}/u.test(value), { message: ERROR_MESSAGES.PASSWORD_NUMBER, params: { validationCode: VALIDATION_ERROR_CODES.PASSWORD_NUMBER } })
    .refine((value) => /[\p{P}\p{S}]/u.test(value), { message: ERROR_MESSAGES.PASSWORD_SYMBOL, params: { validationCode: VALIDATION_ERROR_CODES.PASSWORD_SYMBOL } });

export const registerSchema = z.object({
    name: z
        .string({ error: ERROR_MESSAGES.NAME_REQUIRED })
        .trim()
        .min(2, ERROR_MESSAGES.NAME_MIN_LENGTH)
        .max(100, ERROR_MESSAGES.NAME_MAX_LENGTH),
    email: z.email(ERROR_MESSAGES.EMAIL_INVALID).trim().toLowerCase(),
    password: passwordSchema,
    phoneNumber: phoneNumberSchema.optional(),
});

export const loginSchema = z.object({
    email: z.email(ERROR_MESSAGES.EMAIL_INVALID).trim().toLowerCase(),
    password: z.string({ error: ERROR_MESSAGES.INVALID_CREDENTIALS }),
});

export const googleLoginSchema = z.object({
    idToken: z
        .string({ error: ERROR_MESSAGES.GOOGLE_TOKEN_REQUIRED })
        .min(1, ERROR_MESSAGES.GOOGLE_TOKEN_REQUIRED),
});

export const googleAuthConfigSchema = z.object({
    clientId: z.string().min(1),
});

export const forgotPasswordSchema = z.object({
    email: z.email(ERROR_MESSAGES.EMAIL_INVALID).trim().toLowerCase(),
});

export const resetPasswordSchema = z.object({
    token: z
        .string({ error: ERROR_MESSAGES.RESET_TOKEN_REQUIRED })
        .min(1, ERROR_MESSAGES.RESET_TOKEN_REQUIRED),
    password: passwordSchema,
});

export const userRoleSchema = z.enum(['client', 'admin']);

export const authUserSchema = z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    email: z.email(ERROR_MESSAGES.EMAIL_INVALID).trim().toLowerCase(),
    role: userRoleSchema,
    phoneNumber: phoneNumberSchema.nullable().optional(),
});

export const authPayloadSchema = z.object({
    token: z.string().min(1),
    user: authUserSchema,
});

export const authSessionSchema = z.object({
    user: authUserSchema,
});

export const jwtPayloadSchema = z.object({
    userId: z.string().min(1),
    email: z.email(),
    role: userRoleSchema,
});

export type RegisterRequest = z.infer<typeof registerSchema>;
export type LoginRequest = z.infer<typeof loginSchema>;
export type GoogleLoginRequest = z.infer<typeof googleLoginSchema>;
export type ForgotPasswordRequest = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordRequest = z.infer<typeof resetPasswordSchema>;
export type AuthUser = z.infer<typeof authUserSchema>;
export type AuthResponse = z.infer<typeof authPayloadSchema>;
export type JwtClaims = z.infer<typeof jwtPayloadSchema>;
