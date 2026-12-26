import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { resetPrismaClient, setPrismaClient } from '../../database/prisma';
import { InstagramGalleryCacheStore, type InstagramGalleryCachePayload } from './instagram-gallery-cache.store';

describe('InstagramGalleryCacheStore', () => {
    let directory: string;
    let client: PrismaClient;
    const store = new InstagramGalleryCacheStore();

    beforeEach(async () => {
        directory = mkdtempSync(join(tmpdir(), 'ig-cache-test-'));
        client = new PrismaClient({ datasourceUrl: `file:${join(directory, 'test.db')}` });
        setPrismaClient(client);
        await client.$executeRaw`CREATE TABLE "instagram_gallery_cache" ("id" TEXT PRIMARY KEY, "payload" TEXT NOT NULL)`;
    });

    afterEach(async () => {
        await client.$disconnect();
        resetPrismaClient();
        rmSync(directory, { recursive: true, force: true });
    });

    it('returns an empty cache when no snapshot exists', async () => {
        expect((await store.load()).posts).toEqual([]);
    });

    it('persists and reads the cache across store instances', async () => {
        const payload: InstagramGalleryCachePayload = {
            posts: [{ id: 'p-1', permalink: 'https://instagram.com/p/abc', imageUrl: '/api/media/gallery/image.jpg', caption: null, postedAt: null }],
            updatedAt: '2026-01-10T00:00:00.000Z',
            lastSuccessfulSyncAt: '2026-01-10T00:00:00.000Z',
            lastSyncStatus: 'success',
            lastSyncError: null,
        };
        await store.save(payload);
        expect(await new InstagramGalleryCacheStore().load()).toEqual(payload);
    });

    it('does not silently replace invalid cached data', async () => {
        await client.instagramGalleryCache.create({ data: { id: 'gallery', payload: '{}' } });
        await expect(store.load()).rejects.toThrow();
    });
});
