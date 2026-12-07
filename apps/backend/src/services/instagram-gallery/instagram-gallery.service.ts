import { config } from '../../config';
import { ERROR_MESSAGES, InstagramGalleryPost } from '../../contracts';
import { logger } from '../../utils/logger';
import {
    InstagramGalleryCachePayload,
    InstagramGalleryCacheStore,
} from './instagram-gallery-cache.store';
import { InstagramGalleryMediaStorageService } from './instagram-gallery-media-storage.service';

const WEEKLY_SYNC_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_CACHED_POSTS = 300;
const INSTAGRAM_FETCH_LIMIT = 30;
const DEFAULT_BRIGHT_DATA_DATASET_ID = 'gd_lk5ns7kz21pck8jpis';
const RETRY_AFTER_FAILURE_MS = 5 * 60 * 1000;
const SNAPSHOT_POLL_DELAY_MS = 2500;
const SNAPSHOT_POLL_MAX_ATTEMPTS = 30;
const SNAPSHOT_IN_PROGRESS_PATTERN = /still in progress|cannot be retrieved|monitor snapshot|download snapshot/i;

type SyncMode = 'bootstrap' | 'weekly';
type SyncStatus = 'success' | 'failed' | 'idle';
type SnapshotRecordsResult = {
    records: readonly unknown[];
    pending: boolean;
};

export class InstagramGalleryService {
    private posts: InstagramGalleryPost[] = [];
    private cacheLoaded = false;
    private isSyncing = false;
    private lastSyncRequestedAt: number | null = null;
    private lastSuccessfulSyncAt: string | null = null;
    private lastSyncStatus: SyncStatus = 'idle';
    private lastSyncError: string | null = null;
    private weeklySyncTimer: NodeJS.Timeout | null = null;

    private readonly cacheStore = new InstagramGalleryCacheStore(config.photoGallery.cacheFilePath);
    private readonly mediaStorage = new InstagramGalleryMediaStorageService();

    list(): readonly InstagramGalleryPost[] {
        return this.posts;
    }

    async ensureInitialized(): Promise<void> {
        await this.loadCacheIfNeeded();

        if (this.posts.length === 0) {
            this.maybeStartSync('bootstrap');
            return;
        }

        async importSnapshot(snapshotId: string): Promise<{
            snapshotId: string;
            fetched: number;
            normalized: number;
            inserted: number;
            cached: number;
        }> {
            const apiKey = config.photoGallery.apiKey;
            if (!apiKey) {
                throw new Error(ERROR_MESSAGES.PHOTO_GALLERY_NOT_CONFIGURED);
            }

            await this.loadCacheIfNeeded();

            const rawRecords = await this.fetchSnapshotRecordsWithFallback(apiKey, snapshotId);
            const normalizedPosts = this.normalizeRecords(rawRecords);
            const postsWithStableMedia = await this.mediaStorage.persistMany(normalizedPosts);
            const inserted = this.mergeNewPosts(postsWithStableMedia);

            this.lastSuccessfulSyncAt = new Date().toISOString();
            this.lastSyncStatus = 'success';
            this.lastSyncError = null;
            await this.persistCache();

            logger.info('Instagram gallery snapshot imported by admin endpoint', {
                snapshotId,
                fetched: rawRecords.length,
                normalized: normalizedPosts.length,
                inserted,
                cached: this.posts.length,
            });

            return {
                snapshotId,
                fetched: rawRecords.length,
                normalized: normalizedPosts.length,
                inserted,
                cached: this.posts.length,
            };
        }

        if (this.isCacheStaleForCurrentWeek()) {
            this.maybeStartSync('weekly');
        }
    }

    startWeeklySyncJob(): void {
        if (this.weeklySyncTimer) {
            return;
        }

        this.weeklySyncTimer = setInterval(() => {
            this.maybeStartSync('weekly');
        }, WEEKLY_SYNC_INTERVAL_MS);
    }

    stopWeeklySyncJob(): void {
        if (!this.weeklySyncTimer) {
            return;
        }

        clearInterval(this.weeklySyncTimer);
        this.weeklySyncTimer = null;
    }

    private async loadCacheIfNeeded(): Promise<void> {
        if (this.cacheLoaded) {
            return;
        }

        const cached = await this.cacheStore.load();
        this.posts = cached.posts.slice(0, MAX_CACHED_POSTS);
        this.lastSuccessfulSyncAt = cached.lastSuccessfulSyncAt;
        this.lastSyncStatus = cached.lastSyncStatus;
        this.lastSyncError = cached.lastSyncError;
        this.cacheLoaded = true;

        logger.info('Instagram gallery cache loaded', {
            cached: this.posts.length,
            updatedAt: cached.updatedAt,
            lastSuccessfulSyncAt: this.lastSuccessfulSyncAt,
            lastSyncStatus: this.lastSyncStatus,
        });
    }

    private maybeStartSync(mode: SyncMode): void {
        if (this.isSyncing) {
            return;
        }

        const now = Date.now();
        if (
            this.lastSyncStatus === 'failed' &&
            this.lastSyncRequestedAt !== null &&
            now - this.lastSyncRequestedAt < RETRY_AFTER_FAILURE_MS
        ) {
            return;
        }

        this.lastSyncRequestedAt = now;
        void this.syncFromBrightData(mode);
    }

    private async syncFromBrightData(mode: SyncMode): Promise<void> {
        if (this.isSyncing) {
            logger.warn('Skipping instagram gallery sync because another sync is already running', {
                mode,
            });
            return;
        }

        const apiKey = config.photoGallery.apiKey;
        if (!apiKey) {
            logger.error(ERROR_MESSAGES.PHOTO_GALLERY_NOT_CONFIGURED);
            return;
        }

        this.isSyncing = true;
        try {
            const rawRecords = await this.fetchBrightDataRecords(apiKey, mode);
            const normalizedPosts = this.normalizeRecords(rawRecords);
            const postsWithStableMedia = await this.mediaStorage.persistMany(normalizedPosts);
            const inserted = this.mergeNewPosts(postsWithStableMedia);

            this.lastSuccessfulSyncAt = new Date().toISOString();
            this.lastSyncStatus = 'success';
            this.lastSyncError = null;
            await this.persistCache();

            logger.info('Instagram gallery sync completed', {
                mode,
                fetched: rawRecords.length,
                normalized: normalizedPosts.length,
                persistedToR2: postsWithStableMedia.filter((post) => this.isR2Url(post.imageUrl)).length,
                inserted,
                cached: this.posts.length,
            });
        } catch (error) {
            this.lastSyncStatus = 'failed';
            this.lastSyncError = error instanceof Error ? error.message : 'Unknown error';
            await this.persistCache();

            logger.error('Instagram gallery sync failed', {
                mode,
                message: this.lastSyncError,
            });
        } finally {
            this.isSyncing = false;
        }
    }

    private async fetchBrightDataRecords(apiKey: string, mode: SyncMode): Promise<readonly unknown[]> {
        const configuredDatasetId = config.photoGallery.datasetId;
        try {
            return await this.scrapeWithDatasetId(apiKey, configuredDatasetId, mode);
        } catch (error) {
            const shouldRetryWithDefaultDataset =
                configuredDatasetId !== DEFAULT_BRIGHT_DATA_DATASET_ID &&
                error instanceof Error &&
                /dataset does not exist/i.test(error.message);

            if (!shouldRetryWithDefaultDataset) {
                throw error;
            }

            logger.warn('Instagram gallery sync failed for configured dataset id; retrying fallback dataset id', {
                configuredDatasetId,
                fallbackDatasetId: DEFAULT_BRIGHT_DATA_DATASET_ID,
            });

            return this.scrapeWithDatasetId(apiKey, DEFAULT_BRIGHT_DATA_DATASET_ID, mode);
        }
    }

    private async scrapeWithDatasetId(
        apiKey: string,
        datasetId: string,
        mode: SyncMode,
    ): Promise<readonly unknown[]> {
        const scrapeResponse = await fetch(this.buildScrapeUrl(datasetId), {
            method: 'POST',
            headers: {
                Authorization: this.authorizationHeaderValue(apiKey),
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                input: [
                    {
                        url: config.photoGallery.instagramUrl,
                        num_of_posts: INSTAGRAM_FETCH_LIMIT,
                        post_type: 'post',
                        start_date: '',
                        end_date: '',
                        posts_to_not_include: mode === 'weekly' ? this.posts.map((post) => post.id) : [],
                    },
                ],
                limit_per_input: null,
            }),
        });

        if (!scrapeResponse.ok) {
            const detail = await scrapeResponse.text();
            throw new Error(`Bright Data scrape failed (${scrapeResponse.status}): ${detail}`);
        }

        const scrapePayload = (await scrapeResponse.json()) as unknown;
        return this.resolveRecordsPayload(apiKey, scrapePayload);
    }

    private buildScrapeUrl(datasetId: string): string {
        return (
            `https://api.brightdata.com/datasets/v3/scrape` +
            `?dataset_id=${encodeURIComponent(datasetId)}` +
            `&notify=false&include_errors=true&type=discover_new&discover_by=url`
        );
    }

    private async resolveRecordsPayload(apiKey: string, payload: unknown): Promise<readonly unknown[]> {
        const directRecords = this.extractRecords(payload);
        if (directRecords.length > 0) {
            return directRecords;
        }

        const objectPayload = this.asRecord(payload);
        if (!objectPayload) {
            return [];
        }

        const snapshotId = this.pickString(objectPayload, ['snapshot_id', 'snapshotId']);
        if (!snapshotId) {
            return [];
        }

        if (this.isSnapshotStillInProgressPayload(objectPayload, snapshotId)) {
            logger.info('Bright Data scrape payload is still in progress. Switching to snapshot download flow.', {
                snapshotId,
            });
        }

        return this.fetchSnapshotRecordsWithFallback(apiKey, snapshotId);
    }

    private async fetchSnapshotRecordsWithFallback(apiKey: string, snapshotId: string): Promise<readonly unknown[]> {
        await this.waitForSnapshotReady(apiKey, snapshotId);

        const firstAttempt = await this.fetchSnapshotRecords(apiKey, snapshotId);
        if (!firstAttempt.pending) {
            return firstAttempt.records;
        }

        logger.warn('Bright Data snapshot download still pending after monitor-ready status. Retrying once.', {
            snapshotId,
        });

        await this.waitForSnapshotReady(apiKey, snapshotId);
        const secondAttempt = await this.fetchSnapshotRecords(apiKey, snapshotId);
        if (!secondAttempt.pending) {
            return secondAttempt.records;
        }

        throw new Error('Bright Data snapshot is still in progress after fallback retries.');
    }

    private async waitForSnapshotReady(apiKey: string, snapshotId: string): Promise<void> {
        for (let attempt = 1; attempt <= SNAPSHOT_POLL_MAX_ATTEMPTS; attempt++) {
            const response = await fetch(
                `https://api.brightdata.com/datasets/v3/progress/${encodeURIComponent(snapshotId)}`,
                {
                    headers: { Authorization: this.authorizationHeaderValue(apiKey) },
                },
            );

            if (!response.ok) {
                const detail = await response.text();
                throw new Error(`Bright Data progress failed (${response.status}): ${detail}`);
            }

            const payload = (await response.json()) as unknown;
            const objectPayload = this.asRecord(payload);
            const status = objectPayload ? this.pickString(objectPayload, ['status']) : null;

            if (status === 'ready') {
                return;
            }

            if (status === 'failed' || status === 'canceled') {
                const errorMessage = objectPayload
                    ? this.pickString(objectPayload, ['error', 'error_message'])
                    : null;
                throw new Error(
                    `Bright Data snapshot status is "${status}"${errorMessage ? `: ${errorMessage}` : ''}`,
                );
            }

            if (attempt < SNAPSHOT_POLL_MAX_ATTEMPTS) {
                await this.delay(SNAPSHOT_POLL_DELAY_MS);
            }
        }

        throw new Error('Bright Data snapshot did not become ready in time.');
    }

    private async fetchSnapshotRecords(apiKey: string, snapshotId: string): Promise<SnapshotRecordsResult> {
        const response = await fetch(
            `https://api.brightdata.com/datasets/v3/snapshot/${encodeURIComponent(snapshotId)}?format=json`,
            {
                headers: { Authorization: this.authorizationHeaderValue(apiKey) },
            },
        );

        if (!response.ok) {
            const detail = await response.text();
            throw new Error(`Bright Data snapshot failed (${response.status}): ${detail}`);
        }

        const payload = await this.parseSnapshotPayload(response);
        if (this.isSnapshotStillInProgressPayload(payload, snapshotId)) {
            return { records: [], pending: true };
        }

        return { records: this.extractRecords(payload), pending: false };
    }

    private isSnapshotStillInProgressPayload(payload: unknown, snapshotId: string): boolean {
        const objectPayload = this.asRecord(payload);
        if (!objectPayload) {
            return false;
        }

        const payloadSnapshotId = this.pickString(objectPayload, ['snapshot_id', 'snapshotId']);
        if (!payloadSnapshotId || payloadSnapshotId !== snapshotId) {
            return false;
        }

        const message = this.pickString(objectPayload, ['message', 'detail', 'error']);
        return Boolean(message && SNAPSHOT_IN_PROGRESS_PATTERN.test(message));
    }

    private async parseSnapshotPayload(response: Response): Promise<unknown> {
        const text = await response.text();

        try {
            return JSON.parse(text) as unknown;
        } catch {
            // Continue with fallback strategies.
        }

        const ndjsonParsed = this.parseAsNdjson(text);
        if (ndjsonParsed.length > 0) {
            logger.info('Instagram snapshot parsed as NDJSON', { items: ndjsonParsed.length });
            return ndjsonParsed;
        }

        const concatenatedParsed = this.parseAsConcatenatedJson(text);
        if (concatenatedParsed.length > 0) {
            logger.info('Instagram snapshot parsed as concatenated JSON', {
                chunks: concatenatedParsed.length,
            });
            return concatenatedParsed;
        }

        throw new Error('Failed to parse Bright Data snapshot payload.');
    }

    private parseAsNdjson(text: string): unknown[] {
        const lines = text
            .split('\n')
            .map((line) => line.trim())
            .filter((line) => line.length > 0);

        if (lines.length === 0) {
            return [];
        }

        const parsed: unknown[] = [];
        for (const line of lines) {
            try {
                parsed.push(JSON.parse(line) as unknown);
            } catch {
                return [];
            }
        }

        return parsed;
    }

    private parseAsConcatenatedJson(text: string): unknown[] {
        let remaining = text.trim();
        const parsed: unknown[] = [];

        while (remaining.length > 0) {
            try {
                parsed.push(JSON.parse(remaining) as unknown);
                break;
            } catch (error) {
                const position = this.extractJsonErrorPosition(error);
                if (position === null || position <= 0 || position >= remaining.length) {
                    return [];
                }

                const candidate = remaining.slice(0, position).trim();
                if (!candidate) {
                    return [];
                }

                try {
                    parsed.push(JSON.parse(candidate) as unknown);
                    remaining = remaining.slice(position).trim();
                } catch {
                    return [];
                }
            }
        }

        return parsed;
    }

    private extractJsonErrorPosition(error: unknown): number | null {
        if (!(error instanceof Error)) {
            return null;
        }

        const match = error.message.match(/position (\d+)/i);
        if (!match) {
            return null;
        }

        const value = Number.parseInt(match[1], 10);
        return Number.isFinite(value) ? value : null;
    }

    private extractRecords(payload: unknown): unknown[] {
        if (Array.isArray(payload)) {
            const flattened: unknown[] = [];

            for (const item of payload) {
                if (Array.isArray(item)) {
                    flattened.push(...item);
                    continue;
                }

                const objectItem = this.asRecord(item);
                if (!objectItem) {
                    flattened.push(item);
                    continue;
                }

                const nested = this.pickArray(objectItem, ['data', 'records', 'items', 'results']);
                if (nested) {
                    flattened.push(...nested);
                } else {
                    flattened.push(item);
                }
            }

            return flattened;
        }

        const objectPayload = this.asRecord(payload);
        if (!objectPayload) {
            return [];
        }

        return this.pickArray(objectPayload, ['data', 'records', 'items', 'results']) ?? [];
    }

    private normalizeRecords(records: readonly unknown[]): InstagramGalleryPost[] {
        const normalized: InstagramGalleryPost[] = [];
        for (const record of records) {
            const post = this.toInstagramPost(record);
            if (post) {
                normalized.push(post);
            }
        }
        return normalized;
    }

    private toInstagramPost(record: unknown): InstagramGalleryPost | null {
        const objectRecord = this.asRecord(record);
        if (!objectRecord) {
            return null;
        }

        const id = this.pickString(objectRecord, ['post_id', 'id', 'pk', 'shortcode']);
        if (!id) {
            return null;
        }

        const imageUrl = this.pickImageUrl(objectRecord);
        if (!imageUrl) {
            return null;
        }

        const permalink =
            this.pickString(objectRecord, ['permalink', 'post_url', 'url', 'link']) ??
            this.shortcodeToPermalink(this.pickString(objectRecord, ['shortcode']));
        if (!permalink || !this.isValidUrl(permalink)) {
            return null;
        }

        const postedAt = this.normalizePostedAt(
            this.pickUnknown(objectRecord, ['date_posted', 'timestamp', 'taken_at', 'created_at', 'date']),
        );
        const caption = this.normalizeCaption(this.pickUnknown(objectRecord, ['description', 'caption', 'text']));

        return {
            id: id.trim(),
            permalink,
            imageUrl,
            caption,
            postedAt,
        };
    }

    private mergeNewPosts(incomingPosts: readonly InstagramGalleryPost[]): number {
        const currentKeys = new Set(this.posts.map((post) => this.postKey(post)));
        const next: InstagramGalleryPost[] = [];

        for (const post of incomingPosts) {
            const key = this.postKey(post);
            if (currentKeys.has(key)) {
                continue;
            }
            currentKeys.add(key);
            next.push(post);
        }

        if (next.length === 0) {
            return 0;
        }

        this.posts = [...next, ...this.posts].slice(0, MAX_CACHED_POSTS);
        return next.length;
    }

    private async persistCache(): Promise<void> {
        const payload: InstagramGalleryCachePayload = {
            posts: [...this.posts],
            updatedAt: new Date().toISOString(),
            lastSuccessfulSyncAt: this.lastSuccessfulSyncAt,
            lastSyncStatus: this.lastSyncStatus,
            lastSyncError: this.lastSyncError,
        };
        await this.cacheStore.save(payload);
    }

    private isCacheStaleForCurrentWeek(): boolean {
        if (!this.lastSuccessfulSyncAt) {
            return true;
        }

        return this.toWeekKey(this.lastSuccessfulSyncAt) !== this.toWeekKey(new Date().toISOString());
    }

    private toWeekKey(value: string): string {
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) {
            return '';
        }

        const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 1);
        const currentDay = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
        const dayOffset = Math.floor((currentDay - startOfYear) / (24 * 60 * 60 * 1000));
        const weekNumber = Math.floor(dayOffset / 7) + 1;
        return `${date.getUTCFullYear()}-W${String(weekNumber).padStart(2, '0')}`;
    }

    private postKey(post: InstagramGalleryPost): string {
        return `${post.id}::${post.permalink}`;
    }

    private shortcodeToPermalink(shortcode: string | null): string | null {
        if (!shortcode) {
            return null;
        }
        return `https://www.instagram.com/p/${shortcode}/`;
    }

    private normalizeCaption(value: unknown): string | null {
        if (typeof value === 'string') {
            const trimmed = value.trim();
            return trimmed.length > 0 ? trimmed : null;
        }

        const objectValue = this.asRecord(value);
        if (!objectValue) {
            return null;
        }

        const text = this.pickString(objectValue, ['text']);
        if (!text) {
            return null;
        }

        const trimmed = text.trim();
        return trimmed.length > 0 ? trimmed : null;
    }

    private normalizePostedAt(value: unknown): string | null {
        if (typeof value === 'string') {
            const parsed = new Date(value);
            return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
        }

        if (typeof value === 'number' && Number.isFinite(value)) {
            const milliseconds = value > 9_999_999_999 ? value : value * 1000;
            const parsed = new Date(milliseconds);
            return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
        }

        return null;
    }

    private pickImageUrl(record: Record<string, unknown>): string | null {
        const direct = this.pickString(record, [
            'display_url',
            'image_url',
            'thumbnail_url',
            'thumbnail',
            'image',
            'image_src',
        ]);
        if (direct && this.isValidUrl(direct) && this.isLikelyImageAssetUrl(direct)) {
            return direct;
        }

        const images = this.pickUnknown(record, ['photos', 'images', 'thumbnails', 'post_content']);
        if (!Array.isArray(images)) {
            return null;
        }

        for (const entry of images) {
            if (typeof entry === 'string' && this.isValidUrl(entry) && this.isLikelyImageAssetUrl(entry)) {
                return entry;
            }

            const entryObject = this.asRecord(entry);
            if (!entryObject) {
                continue;
            }

            const url = this.pickString(entryObject, ['url', 'src', 'image_url', 'thumbnail']);
            if (url && this.isValidUrl(url) && this.isLikelyImageAssetUrl(url)) {
                return url;
            }
        }

        return null;
    }

    private isValidUrl(value: string): boolean {
        try {
            new URL(value);
            return true;
        } catch {
            return false;
        }
    }

    private isLikelyImageAssetUrl(value: string): boolean {
        try {
            const parsed = new URL(value);
            const host = parsed.hostname.toLowerCase();
            const path = parsed.pathname.toLowerCase();

            if (
                (host === 'instagram.com' || host === 'www.instagram.com') &&
                (/^\/p\/[^/]+\/?$/.test(path) || /^\/reel\/[^/]+\/?$/.test(path))
            ) {
                return false;
            }

            if (/\.(jpg|jpeg|png|webp|gif|avif)$/i.test(path)) {
                return true;
            }

            const format = parsed.searchParams.get('format')?.toLowerCase();
            if (format && ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'].includes(format)) {
                return true;
            }

            return host.includes('cdninstagram') || host.endsWith('.fbcdn.net');
        } catch {
            return false;
        }
    }

    private isR2Url(value: string): boolean {
        const baseUrl = config.r2.r2BaseUrl;
        return Boolean(baseUrl && value.startsWith(`${baseUrl}/`));
    }

    private authorizationHeaderValue(apiKey: string): string {
        const tokenPrefix = String.fromCharCode(66, 101, 97, 114, 101, 114);
        return `${tokenPrefix} ${apiKey}`;
    }

    private pickString(record: Record<string, unknown>, keys: readonly string[]): string | null {
        for (const key of keys) {
            const value = record[key];
            if (typeof value !== 'string') {
                continue;
            }
            const trimmed = value.trim();
            if (trimmed) {
                return trimmed;
            }
        }
        return null;
    }

    private pickUnknown(record: Record<string, unknown>, keys: readonly string[]): unknown {
        for (const key of keys) {
            if (key in record) {
                return record[key];
            }
        }
        return undefined;
    }

    private pickArray(record: Record<string, unknown>, keys: readonly string[]): unknown[] | null {
        const value = this.pickUnknown(record, keys);
        return Array.isArray(value) ? value : null;
    }

    private asRecord(value: unknown): Record<string, unknown> | null {
        if (typeof value !== 'object' || value === null || Array.isArray(value)) {
            return null;
        }
        return value as Record<string, unknown>;
    }

    private async delay(milliseconds: number): Promise<void> {
        await new Promise((resolve) => {
            setTimeout(resolve, milliseconds);
        });
    }
}

export const instagramGalleryService = new InstagramGalleryService();
