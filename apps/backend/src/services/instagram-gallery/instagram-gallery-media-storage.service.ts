import { createHash } from 'crypto';
import { config } from '../../config';
import { InstagramGalleryPost } from '../../contracts';
import { getInstagramGalleryMediaBucket } from '../../runtime/instagram-gallery-media.binding';
import { logger } from '../../utils/logger';

const INSTAGRAM_MEDIA_PREFIX = 'gallery';

export class InstagramGalleryMediaStorageService {
    private bucketUnavailableLogged = false;
    private baseUrlUnavailableLogged = false;

    async persistMany(posts: readonly InstagramGalleryPost[]): Promise<InstagramGalleryPost[]> {
        if (posts.length === 0) {
            return [];
        }

        const baseUrl = config.r2.r2BaseUrl;
        if (!baseUrl) {
            if (!this.baseUrlUnavailableLogged) {
                logger.warn('Skipping Instagram media persistence because R2_BASE_URL is not configured');
                this.baseUrlUnavailableLogged = true;
            }
            return [...posts];
        }

        const bucket = getInstagramGalleryMediaBucket();
        if (!bucket) {
            if (!this.bucketUnavailableLogged) {
                logger.warn('Skipping Instagram media persistence because R2 bucket binding is unavailable');
                this.bucketUnavailableLogged = true;
            }
            return [...posts];
        }

        const persistedPosts = await Promise.all(
            posts.map(async (post) => {
                try {
                    return await this.persistPostMedia(post, baseUrl, bucket);
                } catch (error) {
                    logger.warn('Failed to persist Instagram media in R2; keeping source URL', {
                        postId: post.id,
                        message: error instanceof Error ? error.message : 'Unknown error',
                    });
                    return post;
                }
            }),
        );

        return persistedPosts;
    }

    private async persistPostMedia(
        post: InstagramGalleryPost,
        baseUrl: string,
        bucket: NonNullable<ReturnType<typeof getInstagramGalleryMediaBucket>>,
    ): Promise<InstagramGalleryPost> {
        if (this.isManagedByR2(post.imageUrl, baseUrl)) {
            return post;
        }

        const source = await this.downloadSourceImage(post.imageUrl);
        const extension = this.resolveExtension(source.contentType, post.imageUrl);
        const objectKey = this.buildObjectKey(post.id, post.imageUrl, extension);

        const existingObject = await bucket.head(objectKey);
        if (!existingObject) {
            await bucket.put(objectKey, source.buffer, {
                httpMetadata: { contentType: source.contentType },
                customMetadata: {
                    sourceUrlHash: this.hash(post.imageUrl),
                    postId: post.id,
                },
            });
        }

        return {
            ...post,
            imageUrl: `${baseUrl}/${objectKey}`,
        };
    }

    private async downloadSourceImage(url: string): Promise<{ buffer: ArrayBuffer; contentType: string }> {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Image download failed (${response.status})`);
        }

        const contentType = response.headers.get('content-type')?.trim() ?? '';
        if (!contentType.toLowerCase().startsWith('image/')) {
            throw new Error(`Invalid image content-type: "${contentType || 'unknown'}"`);
        }

        return {
            buffer: await response.arrayBuffer(),
            contentType,
        };
    }

    private buildObjectKey(postId: string, imageUrl: string, extension: string): string {
        const sanitizedPostId = postId.trim().replace(/[^a-zA-Z0-9_-]+/g, '-');
        const urlHash = this.hash(imageUrl).slice(0, 12);
        return `${INSTAGRAM_MEDIA_PREFIX}/${sanitizedPostId}-${urlHash}.${extension}`;
    }

    private hash(value: string): string {
        return createHash('sha1').update(value).digest('hex');
    }

    private resolveExtension(contentType: string, url: string): string {
        const normalized = contentType.toLowerCase().split(';', 1)[0].trim();
        if (normalized === 'image/jpeg') {
            return 'jpg';
        }
        if (normalized === 'image/png') {
            return 'png';
        }
        if (normalized === 'image/webp') {
            return 'webp';
        }
        if (normalized === 'image/gif') {
            return 'gif';
        }

        const pathname = this.safePathname(url);
        const filename = pathname.split('/').pop() ?? '';
        const fromUrl = filename.includes('.') ? filename.split('.').pop() ?? '' : '';
        const sanitized = fromUrl.toLowerCase().replace(/[^a-z0-9]/g, '');
        return sanitized || 'jpg';
    }

    private safePathname(value: string): string {
        try {
            return new URL(value).pathname;
        } catch {
            return '';
        }
    }

    private isManagedByR2(imageUrl: string, baseUrl: string): boolean {
        return imageUrl.startsWith(`${baseUrl}/`);
    }
}
