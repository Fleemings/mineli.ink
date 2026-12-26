import { PrismaRequestAuditRepository, RequestAuditRepository } from '../../repositories/request-audit.repository';
import { logger } from '../../utils/logger';

const DAY_MS = 24 * 60 * 60 * 1000;

export async function cleanRequestAudits(
    repository: RequestAuditRepository = new PrismaRequestAuditRepository(),
    now = new Date(),
): Promise<void> {
    await repository.deleteBefore(new Date(now.getTime() - 90 * DAY_MS));
}

export async function runRequestAuditCleanup(repository?: RequestAuditRepository): Promise<void> {
    try {
        await cleanRequestAudits(repository);
    } catch {
        logger.error('Request audit cleanup failed');
    }
}

export function startRequestAuditCleanup(): () => void {
    void runRequestAuditCleanup();
    const timer = setInterval(() => void runRequestAuditCleanup(), DAY_MS);
    return () => clearInterval(timer);
}
