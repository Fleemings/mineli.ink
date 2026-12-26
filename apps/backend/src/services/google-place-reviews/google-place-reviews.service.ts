import { config } from '../../config';
import { API_ERROR_CODES } from '@mineli-ink/shared';
import {
    AppError,
    GooglePlaceReview,
    GooglePlaceReviewsPayload,
    HTTP_STATUS,
} from '../../contracts';
import { logger } from '../../utils/logger';
import { GooglePlacesUsageStore } from './google-places-usage.store';

type UsageSnapshot = {
    limit: number;
    used: number;
    remaining: number;
    month: string;
};

type GooglePlaceDetailsResponse = {
    id?: string;
    displayName?: { text?: string };
    rating?: number;
    userRatingCount?: number;
    reviews?: unknown[];
};

type GooglePlacesSearchResponse = {
    places?: Array<{ id?: string }>;
};

export class GooglePlaceReviewsService {
    private static readonly GOOGLE_PLACES_TIMEOUT_MS = 8_000;
    private static readonly GOOGLE_PLACES_LANGUAGE_CODE = 'pt-BR';
    private static readonly SEARCH_FIELD_MASK = 'places.id,places.displayName';
    private static readonly DETAILS_FIELD_MASK = 'id,displayName,rating,userRatingCount,reviews';

    private readonly usageStore = new GooglePlacesUsageStore();
    private resolvedPlaceId: string | null = null;

    async list(): Promise<GooglePlaceReviewsPayload> {
        if (!config.googlePlaces.fetchEnabled) {
            return {
                placeName: 'Mineli Silva Tattoo',
                placeRating: null,
                totalRatings: null,
                monthlyUsage: await this.getUsageSnapshot(),
                reviews: [],
            };
        }

        const apiKey = config.googlePlaces.apiKey;
        if (!apiKey) {
            throw new AppError(HTTP_STATUS.SERVICE_UNAVAILABLE, 'Google Places is unavailable.', API_ERROR_CODES.GOOGLE_PLACES_NOT_CONFIGURED);
        }

        const placeId = await this.resolvePlaceId(apiKey);
        const details = await this.fetchPlaceDetails(apiKey, placeId);

        const payload: GooglePlaceReviewsPayload = {
            placeName: details.displayName?.text?.trim() || 'Mineli Silva Tattoo',
            placeRating: typeof details.rating === 'number' ? details.rating : null,
            totalRatings: typeof details.userRatingCount === 'number' ? details.userRatingCount : null,
            monthlyUsage: await this.getUsageSnapshot(),
            reviews: this.mapReviews(details.reviews),
        };
        return payload;
    }

    private async resolvePlaceId(apiKey: string): Promise<string> {
        const configured = config.googlePlaces.placeId;
        if (configured) {
            return configured;
        }

        if (this.resolvedPlaceId) {
            return this.resolvedPlaceId;
        }

        const query = config.googlePlaces.textQuery;
        const quotaAfterCall = await this.consumeQuota(1);
        logger.info('Google Places text-search request consumed', {
            month: quotaAfterCall.month,
            used: quotaAfterCall.used,
            limit: quotaAfterCall.limit,
        });

        const body = await this.fetchGooglePlacesJson<GooglePlacesSearchResponse>({
            endpoint: 'https://places.googleapis.com/v1/places:searchText',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Goog-Api-Key': apiKey,
                'X-Goog-FieldMask': GooglePlaceReviewsService.SEARCH_FIELD_MASK,
            },
            body: JSON.stringify({
                textQuery: query,
                maxResultCount: 1,
                languageCode: GooglePlaceReviewsService.GOOGLE_PLACES_LANGUAGE_CODE,
            }),
            operationName: 'Google Places search',
        });
        const placeId = body.places?.[0]?.id;
        if (!placeId) {
            throw new AppError(
                HTTP_STATUS.NOT_FOUND,
                'Google Places could not find this place.',
                API_ERROR_CODES.GOOGLE_PLACE_NOT_FOUND,
            );
        }

        this.resolvedPlaceId = placeId;
        return placeId;
    }

    private async fetchPlaceDetails(apiKey: string, placeId: string): Promise<GooglePlaceDetailsResponse> {
        const quotaAfterCall = await this.consumeQuota(1);
        logger.info('Google Places details request consumed', {
            month: quotaAfterCall.month,
            used: quotaAfterCall.used,
            limit: quotaAfterCall.limit,
        });

        return this.fetchGooglePlacesJson<GooglePlaceDetailsResponse>({
            endpoint: `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=${encodeURIComponent(
                GooglePlaceReviewsService.GOOGLE_PLACES_LANGUAGE_CODE,
            )}`,
            headers: {
                'X-Goog-Api-Key': apiKey,
                'X-Goog-FieldMask': GooglePlaceReviewsService.DETAILS_FIELD_MASK,
            },
            operationName: 'Google Place Details',
        });
    }

    private mapReviews(reviewsRaw: unknown[] | undefined): GooglePlaceReview[] {
        if (!Array.isArray(reviewsRaw)) {
            return [];
        }

        const mapped: GooglePlaceReview[] = [];
        for (const rawReview of reviewsRaw) {
            if (typeof rawReview !== 'object' || rawReview === null) {
                continue;
            }

            const record = rawReview as Record<string, unknown>;
            const textObject =
                typeof record.originalText === 'object' && record.originalText !== null
                    ? (record.originalText as Record<string, unknown>)
                    : typeof record.text === 'object' && record.text !== null
                      ? (record.text as Record<string, unknown>)
                      : null;

            const comment = this.pickString([textObject?.text, record.text]);
            const authorAttribution =
                typeof record.authorAttribution === 'object' && record.authorAttribution !== null
                    ? (record.authorAttribution as Record<string, unknown>)
                    : null;
            const authorName =
                this.pickString([authorAttribution?.displayName]) ?? 'Cliente verificado';
            const relativeTime =
                this.pickString([record.relativePublishTimeDescription]) ?? 'Recentemente';

            const rating = typeof record.rating === 'number' ? record.rating : null;
            if (!comment || rating === null || rating < 1 || rating > 5) {
                continue;
            }

            const publishTime =
                typeof record.publishTime === 'string' && !Number.isNaN(Date.parse(record.publishTime))
                    ? record.publishTime
                    : null;

            const commentImageUrl = this.pickString([
                this.pickStringFromNestedArray(record, 'photos', ['photoUri']),
                this.pickStringFromNestedArray(record, 'photos', ['url', 'src']),
                this.pickStringFromNestedArray(record, 'images', ['url', 'src']),
            ]);

            mapped.push({
                authorName,
                rating,
                comment,
                relativeTimeDescription: relativeTime,
                publishedAt: publishTime,
                commentImageUrl: commentImageUrl && this.isHttpUrl(commentImageUrl) ? commentImageUrl : null,
            });
        }

        return mapped;
    }

    private async getUsageSnapshot(): Promise<UsageSnapshot> {
        const limit = Math.max(1, config.googlePlaces.monthlyLimit);
        const month = this.currentMonthKey();
        const used = await this.usageStore.count(month);
        return {
            limit,
            used,
            remaining: Math.max(0, limit - used),
            month,
        };
    }

    private async consumeQuota(units: number): Promise<UsageSnapshot> {
        const limit = Math.max(1, config.googlePlaces.monthlyLimit);
        const month = this.currentMonthKey();
        const used = await this.usageStore.consume(month, units, limit);
        if (used === null) {
            throw new AppError(HTTP_STATUS.TOO_MANY_REQUESTS, 'Google Places request limit reached.', API_ERROR_CODES.GOOGLE_PLACES_QUOTA_EXCEEDED);
        }

        return {
            limit,
            month,
            used,
            remaining: Math.max(0, limit - used),
        };
    }

    private currentMonthKey(): string {
        const now = new Date();
        return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    }

    private pickString(values: Array<unknown>): string | null {
        for (const value of values) {
            if (typeof value !== 'string') {
                continue;
            }
            const trimmed = value.trim();
            if (trimmed.length > 0) {
                return trimmed;
            }
        }
        return null;
    }

    private pickStringFromNestedArray(
        source: Record<string, unknown>,
        key: string,
        nestedKeys: readonly string[],
    ): string | null {
        const value = source[key];
        if (!Array.isArray(value)) {
            return null;
        }

        for (const item of value) {
            if (typeof item !== 'object' || item === null) {
                continue;
            }
            const record = item as Record<string, unknown>;
            for (const nestedKey of nestedKeys) {
                const nestedValue = record[nestedKey];
                if (typeof nestedValue !== 'string') {
                    continue;
                }
                const trimmed = nestedValue.trim();
                if (trimmed) {
                    return trimmed;
                }
            }
        }

        return null;
    }

    private isHttpUrl(value: string): boolean {
        if (typeof URL.canParse === 'function') {
            if (!URL.canParse(value)) {
                return false;
            }

            const url = new URL(value);
            return url.protocol === 'http:' || url.protocol === 'https:';
        }

        return /^https?:\/\/\S+$/i.test(value);
    }

    private async fetchGooglePlacesJson<T>(params: {
        endpoint: string;
        method?: 'GET' | 'POST';
        headers: Record<string, string>;
        body?: string;
        operationName: string;
    }): Promise<T> {
        let response: Response;
        try {
            response = await fetch(params.endpoint, {
                method: params.method,
                headers: params.headers,
                body: params.body,
                signal: AbortSignal.timeout(GooglePlaceReviewsService.GOOGLE_PLACES_TIMEOUT_MS),
            });
        } catch (error) {
            logger.error(`${params.operationName} request failed.`, {
                endpoint: params.endpoint,
                error,
            });
            throw new AppError(HTTP_STATUS.SERVICE_UNAVAILABLE, 'Google Places is unavailable.', API_ERROR_CODES.GOOGLE_PLACES_UNAVAILABLE);
        }

        if (!response.ok) {
            const body = await response.text();
            logger.warn(`${params.operationName} returned non-success status.`, {
                endpoint: params.endpoint,
                status: response.status,
                body,
            });
            throw new AppError(
                HTTP_STATUS.SERVICE_UNAVAILABLE,
                'Google Places is unavailable.',
                API_ERROR_CODES.GOOGLE_PLACES_UNAVAILABLE,
            );
        }

        return (await response.json()) as T;
    }
}

export const googlePlaceReviewsService = new GooglePlaceReviewsService();
