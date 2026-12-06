import { z } from 'zod';

export const instagramGalleryPostSchema = z.object({
    id: z.string().min(1),
    permalink: z.url(),
    imageUrl: z.url(),
    caption: z.string().nullable(),
    postedAt: z.string().nullable(),
});

export const instagramGalleryListSchema = z.array(instagramGalleryPostSchema);

export type InstagramGalleryPost = z.infer<typeof instagramGalleryPostSchema>;
