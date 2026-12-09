import { z } from 'zod';
import { instagramGalleryPostSchema } from '../../contracts';
import { getPrismaClient } from '../../database/prisma';

const cacheSchema = z.object({
    posts: z.array(instagramGalleryPostSchema),
    updatedAt: z.string(),
    lastSuccessfulSyncAt: z.string().nullable(),
    lastSyncStatus: z.enum(['success', 'failed', 'idle']),
    lastSyncError: z.string().nullable(),
});

export type InstagramGalleryCachePayload = z.infer<typeof cacheSchema>;

const EMPTY_CACHE: InstagramGalleryCachePayload = {
    posts: [],
    updatedAt: new Date(0).toISOString(),
    lastSuccessfulSyncAt: null,
    lastSyncStatus: 'idle',
    lastSyncError: null,
};

export class InstagramGalleryCacheStore {
    async load(): Promise<InstagramGalleryCachePayload> {
        const row = await getPrismaClient().instagramGalleryCache.findUnique({ where: { id: 'gallery' } });
        if (!row) return { ...EMPTY_CACHE };
        return cacheSchema.parse(JSON.parse(row.payload));
    }

    async save(payload: InstagramGalleryCachePayload): Promise<void> {
        const data = JSON.stringify(cacheSchema.parse(payload));
        await getPrismaClient().instagramGalleryCache.upsert({
            where: { id: 'gallery' },
            create: { id: 'gallery', payload: data },
            update: { payload: data },
        });
    }
}
