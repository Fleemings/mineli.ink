import { Router, Request, Response, NextFunction } from 'express';
import { API_ERROR_CODES } from '@mineli-ink/shared';
import {
    apiSuccessResponseSchema,
    authSessionSchema,
    authUserSchema,
    HTTP_STATUS,
    registerSchema,
    loginSchema,
    googleLoginSchema,
    googleAuthConfigSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    UnauthorizedError,
    type AuthResponse,
} from '../contracts';
import { AuthService } from '../services/auth/auth.service';
import { authMiddleware, validate } from '../middleware';
import { getPrismaClient } from '../database/prisma';
import { PrismaUserRepository } from '../repositories/user.repository';
import type { AuthenticatedRequest } from '../middleware';
import { expiredSessionCookie, sessionCookie } from '../utils/auth-cookie.util';

const router = Router();
const authService = new AuthService();
const userRepository = new PrismaUserRepository();

function sendSession(req: Request, res: Response, result: AuthResponse, status: number): void {
    const cookie = sessionCookie(result.token, req.secure || process.env.NODE_ENV === 'production');
    const response = apiSuccessResponseSchema(authSessionSchema).parse({ success: true, data: { user: result.user } });
    res.set('Set-Cookie', cookie).set('Cache-Control', 'no-store').status(status).json(response);
}

router.get('/google/config', (_req: Request, res: Response, next: NextFunction) => {
    try {
        const data = authService.getGoogleAuthConfig();
        res.set('Cache-Control', 'no-store').json(apiSuccessResponseSchema(googleAuthConfigSchema).parse({ success: true, data }));
    } catch (error) {
        next(error);
    }
});

router.post(
    '/register',
    validate(registerSchema),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await authService.register(req.body);
            sendSession(req, res, result, HTTP_STATUS.CREATED);
        } catch (err) {
            next(err);
        }
    },
);

router.post(
    '/login',
    validate(loginSchema),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await authService.login(req.body);
            sendSession(req, res, result, HTTP_STATUS.OK);
        } catch (err) {
            next(err);
        }
    },
);

router.post(
    '/google',
    validate(googleLoginSchema),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await authService.googleLogin(req.body);
            sendSession(req, res, result, HTTP_STATUS.OK);
        } catch (err) {
            next(err);
        }
    },
);

router.post(
    '/forgot-password',
    validate(forgotPasswordSchema),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await authService.forgotPassword(req.body);
            res.status(HTTP_STATUS.OK).json({
                success: true,
                data: result,
            });
        } catch (err) {
            next(err);
        }
    },
);

router.post(
    '/reset-password',
    validate(resetPasswordSchema),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await authService.resetPassword(req.body);
            sendSession(req, res, result, HTTP_STATUS.OK);
        } catch (err) {
            next(err);
        }
    },
);

router.post('/logout', (req: Request, res: Response) => {
    res.set('Set-Cookie', expiredSessionCookie(req.secure || process.env.NODE_ENV === 'production'))
        .set('Cache-Control', 'no-store')
        .json({ success: true, data: { loggedOut: true } });
});

router.get('/user', authMiddleware, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            throw new UnauthorizedError('Token is invalid or expired', API_ERROR_CODES.TOKEN_INVALID_OR_EXPIRED);
        }

        const user = await userRepository.findById(getPrismaClient(), userId);
        if (!user) {
            throw new UnauthorizedError('Token is invalid or expired', API_ERROR_CODES.TOKEN_INVALID_OR_EXPIRED);
        }

        const parsed = authUserSchema.parse({
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            phoneNumber: user.phoneNumber,
        });
        const response = apiSuccessResponseSchema(authUserSchema).parse({ success: true, data: parsed });
        res.set('Cache-Control', 'no-store').status(HTTP_STATUS.OK).json(response);
    } catch (err) {
        next(err);
    }
});

export default router;
