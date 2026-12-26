import { RequestAuditRepository } from '../../repositories/request-audit.repository';
import { cleanRequestAudits, runRequestAuditCleanup } from './request-audit-retention';

it('uses a strict 90-day UTC cutoff for cleanup', async () => {
    const repository: RequestAuditRepository = {
        create: jest.fn(), update: jest.fn(), deleteBefore: jest.fn().mockResolvedValue(1),
    };
    await cleanRequestAudits(repository, new Date('2026-04-01T15:00:00Z'));
    expect(repository.deleteBefore).toHaveBeenCalledWith(new Date('2026-01-01T15:00:00Z'));
});

it('does not throw when scheduled cleanup fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository: RequestAuditRepository = {
        create: jest.fn(), update: jest.fn(), deleteBefore: jest.fn().mockRejectedValue(new Error('unavailable')),
    };
    await expect(runRequestAuditCleanup(repository)).resolves.toBeUndefined();
    jest.restoreAllMocks();
});
