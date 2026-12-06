jest.mock('../../config', () => ({
    config: {
        r2: {
            r2BaseUrl: 'https://cdn.example.com/mineli',
        },
    },
}));

jest.mock('../../utils/logger', () => ({
    logger: {
        warn: jest.fn(),
        info: jest.fn(),
        error: jest.fn(),
    },
}));

const getInstagramGalleryMediaBucketMock = jest.fn();
jest.mock('../../runtime/instagram-gallery-media.binding', () => ({
    getInstagramGalleryMediaBucket: () => getInstagramGalleryMediaBucketMock(),
}));

import { logger } from '../../utils/logger';
import { InstagramGalleryMediaStorageService } from './instagram-gallery-media-storage.service';

describe('InstagramGalleryMediaStorageService', () => {
    const fetchMock = jest.fn();

    beforeEach(() => {
        fetchMock.mockReset();
        getInstagramGalleryMediaBucketMock.mockReset();
        (logger.warn as jest.Mock).mockClear();
        (global as any).fetch = fetchMock;
    });

    it('returns empty list for empty input', async () => {
        const service = new InstagramGalleryMediaStorageService();
        await expect(service.persistMany([])).resolves.toEqual([]);
    });

    it('keeps post unchanged and warns when bucket is unavailable', async () => {
        getInstagramGalleryMediaBucketMock.mockReturnValue(null);
        const service = new InstagramGalleryMediaStorageService();

        const post = {
            id: 'post-1',
            permalink: 'https://instagram.com/p/a1',
            imageUrl: 'https://instagram-cdn.com/image.jpg',
            caption: null,
            postedAt: null,
        };

        const result = await service.persistMany([post]);
        expect(result).toEqual([post]);
        expect(logger.warn).toHaveBeenCalledWith(
            'Skipping Instagram media persistence because R2 bucket binding is unavailable',
        );
    });

    it('uploads media to R2 and returns stable gallery URL', async () => {
        const bucket = {
            head: jest.fn().mockResolvedValue(null),
            put: jest.fn().mockResolvedValue(undefined),
        };
        getInstagramGalleryMediaBucketMock.mockReturnValue(bucket);

        const binary = new TextEncoder().encode('image-bytes').buffer;
        fetchMock.mockResolvedValue({
            ok: true,
            headers: { get: () => 'image/jpeg' },
            arrayBuffer: async () => binary,
        });

        const service = new InstagramGalleryMediaStorageService();
        const [result] = await service.persistMany([
            {
                id: 'post 1',
                permalink: 'https://instagram.com/p/a1',
                imageUrl: 'https://instagram-cdn.com/path/file',
                caption: null,
                postedAt: null,
            },
        ]);

        expect(bucket.head).toHaveBeenCalledTimes(1);
        expect(bucket.put).toHaveBeenCalledTimes(1);
        expect(result.imageUrl.startsWith('https://cdn.example.com/mineli/gallery/')).toBe(true);
        expect(result.imageUrl.endsWith('.jpg')).toBe(true);
    });

    it('skips upload when object already exists in R2', async () => {
        const bucket = {
            head: jest.fn().mockResolvedValue({ key: 'gallery/post-1-abc.jpg' }),
            put: jest.fn(),
        };
        getInstagramGalleryMediaBucketMock.mockReturnValue(bucket);

        fetchMock.mockResolvedValue({
            ok: true,
            headers: { get: () => 'image/jpeg' },
            arrayBuffer: async () => new TextEncoder().encode('image').buffer,
        });

        const service = new InstagramGalleryMediaStorageService();
        await service.persistMany([
            {
                id: 'post-1',
                permalink: 'https://instagram.com/p/a1',
                imageUrl: 'https://instagram-cdn.com/path/file.jpg',
                caption: null,
                postedAt: null,
            },
        ]);

        expect(bucket.head).toHaveBeenCalledTimes(1);
        expect(bucket.put).not.toHaveBeenCalled();
    });
});
