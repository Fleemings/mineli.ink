import { PrismaClient } from '@prisma/client';
import { PrismaD1 } from '@prisma/adapter-d1';

type D1LikeDatabase = {
    prepare: (query: string) => unknown;
};

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createNodePrismaClient(): PrismaClient {
    return new PrismaClient({
        log: ['error', 'warn'],
    });
}

export function createPrismaClientForD1(database: D1LikeDatabase): PrismaClient {
    const adapter = new PrismaD1(database as ConstructorParameters<typeof PrismaD1>[0]);
    return new PrismaClient({
        adapter,
        log: ['error', 'warn'],
    });
}

export function getPrismaClient(): PrismaClient {
    if (!globalForPrisma.prisma) {
        globalForPrisma.prisma = createNodePrismaClient();
    }

    return globalForPrisma.prisma;
}

export function setPrismaClient(client: PrismaClient): void {
    globalForPrisma.prisma = client;
}

export function resetPrismaClient(): void {
    delete globalForPrisma.prisma;
}
