import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { resetPrismaClient, setPrismaClient } from '../../database/prisma';
import { GooglePlacesUsageStore } from './google-places-usage.store';

describe('GooglePlacesUsageStore', () => {
    let directory: string;
    let client: PrismaClient;
    const store = new GooglePlacesUsageStore();

    beforeEach(async () => {
        directory = mkdtempSync(join(tmpdir(), 'google-usage-test-'));
        client = new PrismaClient({ datasourceUrl: `file:${join(directory, 'test.db')}` });
        setPrismaClient(client);
        await client.$executeRaw`CREATE TABLE "google_places_usage" ("month" TEXT PRIMARY KEY, "count" INTEGER NOT NULL)`;
    });

    afterEach(async () => {
        await client.$disconnect();
        resetPrismaClient();
        rmSync(directory, { recursive: true, force: true });
    });

    it('atomically enforces the monthly limit for concurrent requests', async () => {
        const results = await Promise.all(Array.from({ length: 10 }, () => store.consume('2026-12', 1, 3)));
        expect(results.filter((result) => result !== null).sort()).toEqual([1, 2, 3]);
        expect(await store.count('2026-12')).toBe(3);
        expect(await store.consume('2027-01', 1, 3)).toBe(1);
    });

    it('surfaces database errors instead of allowing an uncounted request', async () => {
        await client.$executeRaw`DROP TABLE "google_places_usage"`;
        await expect(store.consume('2026-12', 1, 3)).rejects.toThrow();
    });
});
