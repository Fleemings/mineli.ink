import { promises as fs } from 'fs';
import path from 'path';
import { InstagramGalleryPost } from '../../contracts';

export type InstagramGalleryCachePayload = {
    posts: InstagramGalleryPost[];
    updatedAt: string;
    lastSuccessfulSyncAt: string | null;
    lastSyncStatus: 'success' | 'failed' | 'idle';
    lastSyncError: string | null;
};

const EMPTY_CACHE: InstagramGalleryCachePayload = {
    posts: [],
    updatedAt: new Date(0).toISOString(),
    lastSuccessfulSyncAt: null,
    lastSyncStatus: 'idle',
    lastSyncError: null,
};

export class InstagramGalleryCacheStore {
    constructor(private readonly filePath: string) {}

    async load(): Promise<InstagramGalleryCachePayload> {
        try {
            const content = await fs.readFile(this.filePath, 'utf8');
            const parsed = JSON.parse(content) as Partial<InstagramGalleryCachePayload>;

            const posts = Array.isArray(parsed.posts) ? parsed.posts : [];
            const updatedAt =
                typeof parsed.updatedAt === 'string' ? parsed.updatedAt : EMPTY_CACHE.updatedAt;
            const lastSuccessfulSyncAt =
                typeof parsed.lastSuccessfulSyncAt === 'string' ? parsed.lastSuccessfulSyncAt : null;
            const lastSyncStatus =
                parsed.lastSyncStatus === 'success' ||
                parsed.lastSyncStatus === 'failed' ||
                parsed.lastSyncStatus === 'idle'
                    ? parsed.lastSyncStatus
                    : 'idle';
            const lastSyncError =
                typeof parsed.lastSyncError === 'string' ? parsed.lastSyncError : null;

            return {
                posts,
                updatedAt,
                lastSuccessfulSyncAt,
                lastSyncStatus,
                lastSyncError,
            };
        } catch (error) {
            const code = this.errorCode(error);
            if (code === 'ENOENT' || code === 'ERR_ACCESS_DENIED') {
                return { ...EMPTY_CACHE };
            }
            return { ...EMPTY_CACHE };
        }
    }

    async save(payload: InstagramGalleryCachePayload): Promise<void> {
        try {
            const directory = path.dirname(this.filePath);
            await fs.mkdir(directory, { recursive: true });

            const tempFilePath = `${this.filePath}.tmp`;
            await fs.writeFile(tempFilePath, JSON.stringify(payload), 'utf8');
            await fs.rename(tempFilePath, this.filePath);
        } catch {
            // Worker runtimes do not guarantee a writable filesystem.
        }
    }

    private errorCode(error: unknown): string | null {
        if (typeof error !== 'object' || error === null) {
            return null;
        }
        if (!('code' in error)) {
            return null;
        }
        return typeof error.code === 'string' ? error.code : null;
    }
}
