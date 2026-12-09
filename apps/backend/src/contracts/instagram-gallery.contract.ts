import { z } from 'zod';

export const instagramGalleryPostSchema = z.object({
    id: z.string().min(1),
    permalink: z.url(),
    imageUrl: z.union([z.url(), z.string().regex(/^\/api\/media\/[^\s?#]+$/)]),
    caption: z.string().nullable(),
    postedAt: z.string().nullable(),
});

export const instagramGalleryListSchema = z.array(instagramGalleryPostSchema);

export const instagramGalleryImportSnapshotRequestSchema = z.object({
    snapshotId: z.string().trim().min(1),
});

export const instagramGalleryImportSnapshotResponseSchema = z.object({
    snapshotId: z.string().min(1),
    fetched: z.number().int().nonnegative(),
    normalized: z.number().int().nonnegative(),
    inserted: z.number().int().nonnegative(),
    cached: z.number().int().nonnegative(),
});

export type InstagramGalleryPost = z.infer<typeof instagramGalleryPostSchema>;
