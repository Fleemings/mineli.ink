import { Prisma, PrismaClient, User } from '@prisma/client';

type DatabaseClient = PrismaClient | Prisma.TransactionClient;

export interface CreateLocalUserInput {
    name: string;
    email: string;
    password: string;
    phoneNumber?: string;
}

export interface CreateGoogleUserInput {
    name: string;
    email: string;
    googleId: string;
    phoneNumber?: string;
}

export interface IUserRepository {
    findByEmail(client: DatabaseClient, email: string): Promise<User | null>;
    findById(client: DatabaseClient, id: string): Promise<User | null>;
    createLocal(client: DatabaseClient, input: CreateLocalUserInput): Promise<User>;
    createGoogle(client: DatabaseClient, input: CreateGoogleUserInput): Promise<User>;
    updateGoogleId(client: DatabaseClient, userId: string, googleId: string): Promise<User>;
    updatePassword(client: DatabaseClient, userId: string, password: string): Promise<User>;
}

export class PrismaUserRepository implements IUserRepository {
    async findByEmail(client: DatabaseClient, email: string): Promise<User | null> {
        return client.user.findUnique({
            where: { email },
        });
    }

    async findById(client: DatabaseClient, id: string): Promise<User | null> {
        return client.user.findUnique({
            where: { id },
        });
    }

    async createLocal(client: DatabaseClient, input: CreateLocalUserInput): Promise<User> {
        return client.user.create({
            data: {
                name: input.name,
                email: input.email,
                password: input.password,
                phoneNumber: input.phoneNumber,
            },
        });
    }

    async createGoogle(client: DatabaseClient, input: CreateGoogleUserInput): Promise<User> {
        return client.user.create({
            data: {
                name: input.name,
                email: input.email,
                googleId: input.googleId,
                phoneNumber: input.phoneNumber,
            },
        });
    }

    async updateGoogleId(client: DatabaseClient, userId: string, googleId: string): Promise<User> {
        return client.user.update({
            where: { id: userId },
            data: { googleId },
        });
    }

    async updatePassword(client: DatabaseClient, userId: string, password: string): Promise<User> {
        return client.user.update({
            where: { id: userId },
            data: { password },
        });
    }
}
