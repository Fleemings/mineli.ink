import { z } from 'zod';

export const googlePlaceReviewSchema = z.object({
    authorName: z.string().min(1),
    rating: z.number().min(1).max(5),
    comment: z.string().min(1),
    relativeTimeDescription: z.string().min(1),
    publishedAt: z.string().nullable(),
    commentImageUrl: z.string().url().nullable(),
});

export const googlePlaceReviewsPayloadSchema = z.object({
    placeName: z.string().min(1),
    placeRating: z.number().min(0).max(5).nullable(),
    totalRatings: z.number().int().nonnegative().nullable(),
    monthlyUsage: z.object({
        limit: z.number().int().positive(),
        used: z.number().int().nonnegative(),
        remaining: z.number().int().nonnegative(),
        month: z.string().regex(/^\d{4}-\d{2}$/),
    }),
    reviews: z.array(googlePlaceReviewSchema),
});

export type GooglePlaceReview = z.infer<typeof googlePlaceReviewSchema>;
export type GooglePlaceReviewsPayload = z.infer<typeof googlePlaceReviewsPayloadSchema>;
