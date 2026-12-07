export type R2ObjectLike = {
    key: string;
    body?: ReadableStream | null;
    arrayBuffer?: () => Promise<ArrayBuffer>;
    httpMetadata?: {
        contentType?: string;
    };
};

export type R2BucketLike = {
    head: (key: string) => Promise<R2ObjectLike | null>;
    get: (key: string) => Promise<R2ObjectLike | null>;
    put: (
        key: string,
        value: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob | null,
        options?: {
            httpMetadata?: {
                contentType?: string;
            };
            customMetadata?: Record<string, string>;
        },
    ) => Promise<unknown>;
};

let instagramGalleryMediaBucket: R2BucketLike | null = null;

export function setInstagramGalleryMediaBucket(bucket: R2BucketLike | null): void {
    instagramGalleryMediaBucket = bucket;
}

export function getInstagramGalleryMediaBucket(): R2BucketLike | null {
    return instagramGalleryMediaBucket;
}
