import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { API_ERROR_CODES } from '@mineli-ink/shared';
import { Prisma, PrismaClient, User } from '@prisma/client';
import { config } from '../../config';
import { getPrismaClient } from '../../database/prisma';
import { IUserRepository, PrismaUserRepository } from '../../repositories/user.repository';
import { EmailService, emailService } from '../email/email.service';
import {
    AuthResponse,
    AppError,
    ForgotPasswordRequest,
    RegisterRequest,
    JwtClaims,
    ConflictError,
    HTTP_STATUS,
    UnauthorizedError,
    LoginRequest,
    GoogleLoginRequest,
    googleAuthConfigSchema,
    AuthUser,
    ResetPasswordRequest,
    ERROR_MESSAGES,
} from '../../contracts';

export class AuthService {
    private readonly googleClient: OAuth2Client;
    private readonly userRepository: IUserRepository;
    private readonly providedDb?: PrismaClient;
    private readonly mailer: EmailService;

    constructor(
        userRepository: IUserRepository = new PrismaUserRepository(),
        db?: PrismaClient,
        mailer: EmailService = emailService,
    ) {
        this.googleClient = new OAuth2Client();
        this.userRepository = userRepository;
        this.providedDb = db;
        this.mailer = mailer;
    }

    private get db(): PrismaClient {
        return this.providedDb ?? getPrismaClient();
    }

    getGoogleAuthConfig(): { clientId: string } {
        return googleAuthConfigSchema.parse({ clientId: config.google.clientId });
    }

    async register(input: RegisterRequest): Promise<AuthResponse> {
        const normalizedEmail = input.email.toLowerCase();

        try {
            return await this.db.$transaction(async (tx) => {
                const existing = await this.userRepository.findByEmail(tx, normalizedEmail);
                if (existing) {
                    throw new ConflictError(ERROR_MESSAGES.EMAIL_ALREADY_REGISTERED, API_ERROR_CODES.EMAIL_ALREADY_REGISTERED);
                }

                const hashedPassword = await bcrypt.hash(input.password, config.bcrypt.rounds);
                const user = await this.userRepository.createLocal(tx, {
                    name: input.name,
                    email: normalizedEmail,
                    password: hashedPassword,
                    phoneNumber: input.phoneNumber,
                });

                return this.buildAuthResponse(user);
            });
        } catch (err) {
            this.rethrowKnownConflict(err);
        }
    }

    async login(input: LoginRequest): Promise<AuthResponse> {
        const user = await this.userRepository.findByEmail(this.db, input.email.toLowerCase());
        if (!user?.password) {
            throw new UnauthorizedError(ERROR_MESSAGES.INVALID_CREDENTIALS, API_ERROR_CODES.INVALID_CREDENTIALS);
        }

        const isValid = await bcrypt.compare(input.password, user.password);
        if (!isValid) {
            throw new UnauthorizedError(ERROR_MESSAGES.INVALID_CREDENTIALS, API_ERROR_CODES.INVALID_CREDENTIALS);
        }

        return this.buildAuthResponse(user);
    }

    async googleLogin(input: GoogleLoginRequest): Promise<AuthResponse> {
        const googleConfig = this.getGoogleAuthConfig();
        const ticket = await this.googleClient.verifyIdToken({
            idToken: input.idToken,
            audience: googleConfig.clientId,
        });

        const payload = ticket.getPayload();
        if (!payload?.email) {
            throw new UnauthorizedError(ERROR_MESSAGES.INVALID_GOOGLE_TOKEN, API_ERROR_CODES.INVALID_GOOGLE_TOKEN);
        }

        const normalizedEmail = payload.email.toLowerCase();

        try {
            return await this.db.$transaction(async (tx) => {
                const existing = await this.userRepository.findByEmail(tx, normalizedEmail);

                if (!existing) {
                    const createdUser = await this.userRepository.createGoogle(tx, {
                        name: payload.name || normalizedEmail.split('@')[0],
                        email: normalizedEmail,
                        googleId: payload.sub,
                    });
                    return this.buildAuthResponse(createdUser);
                }

                if (!existing.googleId) {
                    const updatedUser = await this.userRepository.updateGoogleId(tx, existing.id, payload.sub);
                    return this.buildAuthResponse(updatedUser);
                }

                return this.buildAuthResponse(existing);
            });
        } catch (err) {
            this.rethrowKnownConflict(err);
        }
    }

    async forgotPassword(input: ForgotPasswordRequest): Promise<{ message: string }> {
        const normalizedEmail = input.email.toLowerCase();
        const user = await this.userRepository.findByEmail(this.db, normalizedEmail);
        if (!user) {
            return { message: ERROR_MESSAGES.PASSWORD_RESET_REQUEST_SENT };
        }

        const frontendBaseUrl = config.frontend.baseUrl;
        if (!frontendBaseUrl) {
            throw new AppError(HTTP_STATUS.SERVICE_UNAVAILABLE, ERROR_MESSAGES.PASSWORD_RESET_UNAVAILABLE, API_ERROR_CODES.PASSWORD_RESET_UNAVAILABLE);
        }

        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = this.hashToken(rawToken);
        const expiresAt = new Date(Date.now() + config.auth.passwordResetTokenTtlMinutes * 60_000);

        await this.db.passwordResetToken.create({
            data: {
                userId: user.id,
                tokenHash,
                expiresAt,
            },
        });

        const resetPath = config.frontend.passwordResetPath.startsWith('/')
            ? config.frontend.passwordResetPath
            : `/${config.frontend.passwordResetPath}`;
        let baseUrlEnd = frontendBaseUrl.length;
        while (frontendBaseUrl[baseUrlEnd - 1] === '/') {
            baseUrlEnd -= 1;
        }
        const resetLink = `${frontendBaseUrl.slice(0, baseUrlEnd)}${resetPath}?token=${encodeURIComponent(rawToken)}`;

        try {
            await this.mailer.send({
                to: user.email,
                subject: 'Reset your password',
                html: this.buildResetPasswordEmail(user.name, resetLink),
            });
        } catch {
            throw new AppError(HTTP_STATUS.SERVICE_UNAVAILABLE, ERROR_MESSAGES.PASSWORD_RESET_UNAVAILABLE, API_ERROR_CODES.PASSWORD_RESET_UNAVAILABLE);
        }

        return { message: ERROR_MESSAGES.PASSWORD_RESET_REQUEST_SENT };
    }

    async resetPassword(input: ResetPasswordRequest): Promise<AuthResponse> {
        const tokenHash = this.hashToken(input.token);
        const now = new Date();

        const resetToken = await this.db.passwordResetToken.findUnique({
            where: { tokenHash },
        });

        if (!resetToken || resetToken.usedAt || resetToken.expiresAt <= now) {
            throw new UnauthorizedError(ERROR_MESSAGES.RESET_TOKEN_INVALID_OR_EXPIRED, API_ERROR_CODES.RESET_TOKEN_INVALID_OR_EXPIRED);
        }

        const hashedPassword = await bcrypt.hash(input.password, config.bcrypt.rounds);
        const user = await this.db.$transaction(async (tx) => {
            await tx.passwordResetToken.update({
                where: { id: resetToken.id },
                data: { usedAt: new Date() },
            });
            await tx.passwordResetToken.deleteMany({
                where: {
                    userId: resetToken.userId,
                    id: { not: resetToken.id },
                },
            });
            return this.userRepository.updatePassword(tx, resetToken.userId, hashedPassword);
        });

        return this.buildAuthResponse(user);
    }

    private signToken(user: User): string {
        const payload: JwtClaims = {
            userId: user.id,
            email: user.email,
            role: user.role,
        };
        return jwt.sign(payload, config.jwt.secret, {
            expiresIn: config.jwt.expiresIn,
        } as jwt.SignOptions);
    }

    private toDTO(user: User): AuthUser {
        return {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            phoneNumber: user.phoneNumber,
        };
    }

    private buildAuthResponse(user: User): AuthResponse {
        const token = this.signToken(user);
        return { token, user: this.toDTO(user) };
    }

    private isUniqueConstraintError(err: unknown): boolean {
        const prismaKnownRequestError = Prisma?.PrismaClientKnownRequestError;
        if (typeof prismaKnownRequestError !== 'function') {
            return false;
        }

        return err instanceof prismaKnownRequestError && err.code === 'P2002';
    }

    private rethrowKnownConflict(err: unknown): never {
        if (this.isUniqueConstraintError(err)) {
            throw new ConflictError(ERROR_MESSAGES.EMAIL_ALREADY_REGISTERED, API_ERROR_CODES.EMAIL_ALREADY_REGISTERED);
        }

        throw err;
    }

    private hashToken(token: string): string {
        return crypto.createHash('sha256').update(token).digest('hex');
    }

    private buildResetPasswordEmail(name: string, resetLink: string): string {
        return [
            `<p>Hi ${name},</p>`,
            '<p>We received a request to reset your password.</p>',
            `<p><a href="${resetLink}">Reset your password</a></p>`,
            `<p>This link expires in ${config.auth.passwordResetTokenTtlMinutes} minutes.</p>`,
            '<p>If you did not request this, you can ignore this message.</p>',
        ].join('');
    }
}
