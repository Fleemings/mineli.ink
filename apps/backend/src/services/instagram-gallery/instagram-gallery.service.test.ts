jest.mock('../../config', () => ({
    config: {
        photoGallery: {
            apiKey: 'api-key',
            datasetId: 'dataset-id',
            instagramUrl: 'https://instagram.com/mineli.ink',
            cacheFilePath: '.cache/instagram-gallery-cache.test.json',
        },
        r2: {
            r2BaseUrl: 'https://cdn.example.com/mineli',
        },
    },
}));

jest.mock('../../utils/logger', () => ({
    logger: {
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
    },
}));

import { InstagramGalleryService } from './instagram-gallery.service';
import { config } from '../../config';

describe('InstagramGalleryService', () => {
    afterEach(() => {
        jest.restoreAllMocks();
        jest.useRealTimers();
    });

    it('triggers bootstrap sync when initialized with empty cache', async () => {
        const service = new InstagramGalleryService() as any;
        service.loadCacheIfNeeded = jest.fn().mockResolvedValue(undefined);
        service.posts = [];
        const maybeStartSync = jest.spyOn(service, 'maybeStartSync').mockImplementation(() => undefined);

        await service.ensureInitialized();
        expect(maybeStartSync).toHaveBeenCalledWith('bootstrap', undefined);
    });

    it('triggers weekly sync when cache is stale', async () => {
        const service = new InstagramGalleryService() as any;
        service.loadCacheIfNeeded = jest.fn().mockResolvedValue(undefined);
        service.posts = [
            {
                id: 'p-1',
                permalink: 'https://instagram.com/p/1',
                imageUrl: 'https://cdn.example.com/1.jpg',
                caption: null,
                postedAt: null,
            },
        ];
        service.isCacheStaleForCurrentWeek = jest.fn().mockReturnValue(true);
        const maybeStartSync = jest.spyOn(service, 'maybeStartSync').mockImplementation(() => undefined);

        await service.ensureInitialized();
        expect(maybeStartSync).toHaveBeenCalledWith('weekly', undefined);
    });

    it('does not trigger sync when cache has posts and is fresh', async () => {
        const service = new InstagramGalleryService() as any;
        service.loadCacheIfNeeded = jest.fn().mockResolvedValue(undefined);
        service.posts = [
            {
                id: 'p-1',
                permalink: 'https://instagram.com/p/1',
                imageUrl: 'https://cdn.example.com/1.jpg',
                caption: null,
                postedAt: null,
            },
        ];
        service.isCacheStaleForCurrentWeek = jest.fn().mockReturnValue(false);
        const maybeStartSync = jest.spyOn(service, 'maybeStartSync').mockImplementation(() => undefined);

        await service.ensureInitialized();
        expect(maybeStartSync).not.toHaveBeenCalled();
    });

    it('starts and stops weekly sync timer only once', () => {
        jest.useFakeTimers();
        const service = new InstagramGalleryService();
        const setIntervalSpy = jest.spyOn(global, 'setInterval');
        const clearIntervalSpy = jest.spyOn(global, 'clearInterval');

        service.startWeeklySyncJob();
        service.startWeeklySyncJob();
        expect(setIntervalSpy).toHaveBeenCalledTimes(1);

        service.stopWeeklySyncJob();
        service.stopWeeklySyncJob();
        expect(clearIntervalSpy).toHaveBeenCalledTimes(1);
    });

    it('rejects instagram post permalink as gallery image url', () => {
        const service = new InstagramGalleryService() as any;
        const post = service.toInstagramPost({
            id: 'post-1',
            permalink: 'https://www.instagram.com/p/ABC123/',
            image_url: 'https://www.instagram.com/p/ABC123/',
            caption: 'caption',
        });

        expect(post).toBeNull();
    });

    it('accepts cdn image url for gallery image url', () => {
        const service = new InstagramGalleryService() as any;
        const post = service.toInstagramPost({
            id: 'post-1',
            permalink: 'https://www.instagram.com/p/ABC123/',
            image_url: 'https://scontent.cdninstagram.com/v/t51.2885-15/12345_n.jpg',
            caption: 'caption',
        });

        expect(post?.imageUrl).toBe('https://scontent.cdninstagram.com/v/t51.2885-15/12345_n.jpg');
    });

    it('falls back to download retry when snapshot payload is still in progress', async () => {
        const service = new InstagramGalleryService() as any;
        service.waitForSnapshotReady = jest.fn().mockResolvedValue(undefined);
        service.fetchSnapshotRecords = jest
            .fn()
            .mockResolvedValueOnce({ records: [], pending: true })
            .mockResolvedValueOnce({ records: [{ id: 'post-1' }], pending: false });

        const records = await service.resolveRecordsPayload('api-key', {
            snapshot_id: 'sd_test123',
            message:
                'Your request is still in progress and cannot be retrieved in this call. Use the provided Snapshot ID.',
        });

        expect(service.waitForSnapshotReady).toHaveBeenCalledTimes(2);
        expect(service.fetchSnapshotRecords).toHaveBeenCalledTimes(2);
        expect(records).toEqual([{ id: 'post-1' }]);
    });

    it('parses newline-delimited records returned by the scrape endpoint', async () => {
        const service = new InstagramGalleryService() as any;
        const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(
            new Response('{"id":"post-1"}\n{"id":"post-2"}\n', { status: 200 }),
        );
        const records = await service.scrapeWithDatasetId('api-key', 'dataset-id', 'bootstrap');
        expect(records).toEqual([{ id: 'post-1' }, { id: 'post-2' }]);
        expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    it('reports a missing dataset ID without starting a scrape', async () => {
        jest.replaceProperty(config.photoGallery, 'datasetId', undefined);
        const fetchSpy = jest.spyOn(global, 'fetch');

        await expect(new InstagramGalleryService()['fetchBrightDataRecords']('api-key', 'bootstrap'))
            .rejects.toThrow('Instagram gallery dataset ID is not configured.');
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('reports a missing Instagram URL without starting a scrape', async () => {
        jest.replaceProperty(config.photoGallery, 'instagramUrl', undefined);
        const fetchSpy = jest.spyOn(global, 'fetch');

        await expect(new InstagramGalleryService()['scrapeWithDatasetId']('api-key', 'dataset-id', 'bootstrap'))
            .rejects.toThrow('Instagram gallery URL is not configured.');
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('registers a background sync with the Worker execution context', async () => {
        const service = new InstagramGalleryService() as any;
        const sync = Promise.resolve();
        service.syncFromBrightData = jest.fn().mockReturnValue(sync);
        const waitUntil = jest.fn();
        service.maybeStartSync('bootstrap', waitUntil);
        expect(waitUntil).toHaveBeenCalledWith(sync);
    });
});
