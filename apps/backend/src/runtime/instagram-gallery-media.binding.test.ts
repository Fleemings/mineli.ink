import {
    getInstagramGalleryMediaBucket,
    setInstagramGalleryMediaBucket,
    type R2BucketLike,
} from './instagram-gallery-media.binding';

describe('instagram-gallery-media.binding', () => {
    afterEach(() => {
        setInstagramGalleryMediaBucket(null);
    });

    it('sets and gets the same bucket instance', () => {
        const bucket = {
            head: async () => null,
            get: async () => null,
            put: async () => undefined,
        } satisfies R2BucketLike;

        setInstagramGalleryMediaBucket(bucket);
        expect(getInstagramGalleryMediaBucket()).toBe(bucket);
    });

    it('clears bucket when null is set', () => {
        setInstagramGalleryMediaBucket(null);
        expect(getInstagramGalleryMediaBucket()).toBeNull();
    });
});
