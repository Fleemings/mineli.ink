import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { Prisma, PrismaClient, User } from '@prisma/client';
import { config } from '../../config';
import { getPrismaClient } from '../../database/prisma';
import { IUserRepository, PrismaUserRepository } from '../../repositories/user.repository';
import {
    AuthResponse,
    RegisterRequest,
    JwtClaims,
    ConflictError,
    UnauthorizedError,
    LoginRequest, GoogleLoginRequest, AuthUser,
    ERROR_MESSAGES
} from '../../contracts';

export class AuthService {
    private readonly googleClient: OAuth2Client;
    private readonly userRepository: IUserRepository;
    private readonly db: PrismaClient;

    constructor(
        userRepository: IUserRepository = new PrismaUserRepository(),
        db: PrismaClient = getPrismaClient(),
    ) {
        this.googleClient = new OAuth2Client(config.google.clientId);
        this.userRepository = userRepository;
        this.db = db;
    }

    async register(input: RegisterRequest): Promise<AuthResponse> {
        const normalizedEmail = input.email.toLowerCase();

        try {
            return await this.db.$transaction(async (tx) => {
                const existing = await this.userRepository.findByEmail(tx, normalizedEmail);
                if (existing) {
                    throw new ConflictError(ERROR_MESSAGES.EMAIL_ALREADY_REGISTERED);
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
            if (this.isUniqueConstraintError(err)) {
                throw new ConflictError(ERROR_MESSAGES.EMAIL_ALREADY_REGISTERED);
            }
            throw err;
        }
    }

    async login(input: LoginRequest): Promise<AuthResponse> {
        const user = await this.userRepository.findByEmail(this.db, input.email.toLowerCase());
        if (!user?.password) {
            throw new UnauthorizedError(ERROR_MESSAGES.INVALID_CREDENTIALS);
        }

        const isValid = await bcrypt.compare(input.password, user.password);
        if (!isValid) {
            throw new UnauthorizedError(ERROR_MESSAGES.INVALID_CREDENTIALS);
        }

        return this.buildAuthResponse(user);
    }

    async googleLogin(input: GoogleLoginRequest): Promise<AuthResponse> {
        const ticket = await this.googleClient.verifyIdToken({
            idToken: input.idToken,
            audience: config.google.clientId,
        });

        const payload = ticket.getPayload();
        if (!payload?.email) {
            throw new UnauthorizedError(ERROR_MESSAGES.INVALID_GOOGLE_TOKEN);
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
            if (this.isUniqueConstraintError(err)) {
                throw new ConflictError(ERROR_MESSAGES.EMAIL_ALREADY_REGISTERED);
            }
            throw err;
        }
    }

    private signToken(user: User): string {
        const payload: JwtClaims = {
            userId: user.id,
            email: user.email,
        };
        return jwt.sign(payload, config.jwt.secret, {
            expiresIn: config.jwt.expiresIn,
        } as jwt.SignOptions);
    }

    private toDTO(user: User): AuthUser {
        return {
            name: user.name,
            email: user.email,
            password: user.password,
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
}
