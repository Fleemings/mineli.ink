import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { InstagramGalleryCacheStore, type InstagramGalleryCachePayload } from './instagram-gallery-cache.store';

describe('InstagramGalleryCacheStore', () => {
    const makeTempFilePath = async () => {
        const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ig-cache-store-'));
        return {
            directory,
            filePath: path.join(directory, 'cache.json'),
        };
    };

    it('returns empty cache when file does not exist', async () => {
        const { filePath } = await makeTempFilePath();
        const store = new InstagramGalleryCacheStore(path.join(path.dirname(filePath), 'missing.json'));

        const payload = await store.load();
        expect(payload).toEqual({
            posts: [],
            updatedAt: new Date(0).toISOString(),
            lastSuccessfulSyncAt: null,
            lastSyncStatus: 'idle',
            lastSyncError: null,
        });
    });

    it('saves and loads a complete payload', async () => {
        const { filePath } = await makeTempFilePath();
        const store = new InstagramGalleryCacheStore(filePath);

        const payload: InstagramGalleryCachePayload = {
            posts: [
                {
                    id: 'p-1',
                    permalink: 'https://instagram.com/p/abc',
                    imageUrl: 'https://cdn.example.com/image.jpg',
                    caption: 'Caption',
                    postedAt: '2026-01-01T00:00:00.000Z',
                },
            ],
            updatedAt: '2026-01-10T00:00:00.000Z',
            lastSuccessfulSyncAt: '2026-01-10T00:00:00.000Z',
            lastSyncStatus: 'success',
            lastSyncError: null,
        };

        await store.save(payload);
        const loaded = await store.load();
        expect(loaded).toEqual(payload);
    });

    it('normalizes malformed JSON payload fields', async () => {
        const { filePath } = await makeTempFilePath();
        await fs.writeFile(
            filePath,
            JSON.stringify({
                posts: 'invalid',
                updatedAt: 123,
                lastSuccessfulSyncAt: 123,
                lastSyncStatus: 'unknown',
                lastSyncError: false,
            }),
            'utf8',
        );

        const store = new InstagramGalleryCacheStore(filePath);
        const loaded = await store.load();

        expect(loaded.posts).toEqual([]);
        expect(loaded.updatedAt).toBe(new Date(0).toISOString());
        expect(loaded.lastSuccessfulSyncAt).toBeNull();
        expect(loaded.lastSyncStatus).toBe('idle');
        expect(loaded.lastSyncError).toBeNull();
    });
});
