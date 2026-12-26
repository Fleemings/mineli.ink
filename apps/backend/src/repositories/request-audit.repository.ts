import { Prisma } from '@prisma/client';
import { getPrismaClient } from '../database/prisma';

export type AuditMessage = Prisma.InputJsonObject;
export type AuditStatus = 'pending' | 'sent' | 'failed';

export interface RequestAuditRepository {
    create(type: 'booking', message: AuditMessage): Promise<string>;
    update(id: string, status: AuditStatus, message: AuditMessage): Promise<void>;
    deleteBefore(cutoff: Date): Promise<number>;
}

export class PrismaRequestAuditRepository implements RequestAuditRepository {
    async create(type: 'booking', message: AuditMessage): Promise<string> {
        const now = new Date();
        const audit = await getPrismaClient().requestAudit.create({
            data: { type, status: 'pending', message, createdAt: now, updatedAt: now },
            select: { id: true },
        });
        return audit.id;
    }

    async update(id: string, status: AuditStatus, message: AuditMessage): Promise<void> {
        await getPrismaClient().requestAudit.update({
            where: { id },
            data: { status, message, updatedAt: new Date() },
        });
    }

    async deleteBefore(cutoff: Date): Promise<number> {
        const result = await getPrismaClient().requestAudit.deleteMany({
            where: { createdAt: { lt: cutoff } },
        });
        return result.count;
    }
}
