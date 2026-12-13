import {
    apiSuccessResponseSchema,
    authPayloadSchema,
    bookingSubmitSchema,
    BOOKING_ACCEPTED_IMAGE_MIME_TYPES,
    BOOKING_MAX_FILE_SIZE_BYTES,
    BOOKING_MAX_REFERENCE_IMAGES,
    BOOKING_MIN_REFERENCE_IMAGES,
    flashListSchema,
    flashListQuerySchema,
    flashRequestSchema,
    googleLoginSchema,
    googlePlaceReviewsPayloadSchema,
    HTTP_STATUS,
    ERROR_MESSAGES,
    instagramGalleryListSchema,
    instagramGalleryImportSnapshotRequestSchema,
    instagramGalleryImportSnapshotResponseSchema,
    loginSchema,
    registerSchema,
    UnauthorizedError,
    ValidationFailedError,
    type ValidationError,
} from './contracts';
import { AppError } from './contracts/error.contract';
import { openApiSpec } from './openapi/spec';
import { AuthService } from './services/auth/auth.service';
import { BookingService, type UploadedFile } from './services/booking/booking.service';
import { FlashService } from './services/flash/flash.service';
import { googlePlaceReviewsService } from './services/google-place-reviews/google-place-reviews.service';
import { instagramGalleryService } from './services/instagram-gallery/instagram-gallery.service';
import { createPrismaClientForD1, getPrismaClient, setPrismaClient } from './database/prisma';
import { config, setRuntimeEnv, type AppRuntimeEnv } from './config';
import {
    setInstagramGalleryMediaBucket,
    type R2BucketLike,
    type R2ObjectLike,
} from './runtime/instagram-gallery-media.binding';
import { z } from 'zod';

type D1LikeDatabase = {
    prepare: (query: string) => unknown;
};

export type WorkerEnv = AppRuntimeEnv & {
    MINELI_DB?: D1LikeDatabase;
    MINELI_MEDIA?: R2BucketLike;
    ASSETS: {
        fetch: (request: Request) => Promise<Response>;
    };
};

const flashService = new FlashService();
const bookingService = new BookingService();

let prismaDatabaseBinding: D1LikeDatabase | null = null;

function initializeRuntime(env: WorkerEnv): void {
    setRuntimeEnv(env);
    setInstagramGalleryMediaBucket(env.MINELI_MEDIA ?? null);

    if (env.MINELI_DB && prismaDatabaseBinding !== env.MINELI_DB) {
        setPrismaClient(createPrismaClientForD1(env.MINELI_DB));
        prismaDatabaseBinding = env.MINELI_DB;
        return;
    }

    if (!env.MINELI_DB) {
        getPrismaClient();
    }
}

function json(data: unknown, status: number = HTTP_STATUS.OK): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'content-type': 'application/json; charset=utf-8',
        },
    });
}

function jsonError(error: AppError): Response {
    return json(
        {
            success: false,
            error: error.message,
            errors: error.errors,
        },
        error.statusCode,
    );
}

function validationErrorResponse(issues: ValidationError[]): Response {
    return jsonError(new ValidationFailedError(issues));
}

function toValidationIssues(error: z.ZodError): ValidationError[] {
    return error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
    }));
}

async function parseJsonBody(request: Request): Promise<unknown> {
    try {
        return await request.json();
    } catch {
        throw new ValidationFailedError([{ field: 'body', message: 'Invalid JSON body.' }]);
    }
}

async function parseBookingForm(request: Request): Promise<{
    payload: z.infer<typeof bookingSubmitSchema>;
    files: { referenceImages: UploadedFile[]; placementPhoto?: UploadedFile };
} | Response> {
    const formData = await request.formData();
    const body: Record<string, FormDataEntryValue | FormDataEntryValue[]> = {};

    for (const [key, value] of formData.entries()) {
        if (value instanceof File) {
            continue;
        }

        const current = body[key];
        if (current === undefined) {
            body[key] = value;
            continue;
        }

        if (Array.isArray(current)) {
            current.push(value);
            continue;
        }

        body[key] = [current, value];
    }

    const referenceFileEntries = formData.getAll('referenceImages');
    const referenceFileCandidates = referenceFileEntries.filter((entry): entry is File => entry instanceof File);

    if (
        referenceFileCandidates.length < BOOKING_MIN_REFERENCE_IMAGES ||
        referenceFileCandidates.length > BOOKING_MAX_REFERENCE_IMAGES
    ) {
        return validationErrorResponse([
            {
                field: 'referenceImages',
                message: `Must upload between ${BOOKING_MIN_REFERENCE_IMAGES} and ${BOOKING_MAX_REFERENCE_IMAGES} reference images.`,
            },
        ]);
    }

    const placementEntry = formData.get('placementPhoto');
    const placementFile = placementEntry instanceof File ? placementEntry : undefined;

    const allFiles = [...referenceFileCandidates, ...(placementFile ? [placementFile] : [])];
    for (const file of allFiles) {
        if (file.size > BOOKING_MAX_FILE_SIZE_BYTES) {
            return validationErrorResponse([
                { field: 'files', message: `File "${file.name}" exceeds the ${BOOKING_MAX_FILE_SIZE_BYTES} bytes limit.` },
            ]);
        }

        if (!BOOKING_ACCEPTED_IMAGE_MIME_TYPES.has(file.type)) {
            return validationErrorResponse([
                { field: 'files', message: `File "${file.name}" has unsupported mime type "${file.type}".` },
            ]);
        }
    }

    const parsedPayload = bookingSubmitSchema.safeParse(body);
    if (!parsedPayload.success) {
        return validationErrorResponse(toValidationIssues(parsedPayload.error));
    }

    const toUploadedFile = async (file: File): Promise<UploadedFile> => ({
        originalname: file.name,
        buffer: Buffer.from(await file.arrayBuffer()),
        mimetype: file.type,
    });

    const referenceImages = await Promise.all(referenceFileCandidates.map(toUploadedFile));
    const normalizedPlacementPhoto = placementFile ? await toUploadedFile(placementFile) : undefined;

    return {
        payload: parsedPayload.data,
        files: {
            referenceImages,
            placementPhoto: normalizedPlacementPhoto,
        },
    };
}

function parsePath(url: URL): string {
    return url.pathname.replace(/\/+$/, '') || '/';
}

function normalizeMediaKey(rawKey: string): string | null {
    const key = rawKey.trim();
    if (!key || key.startsWith('/')) {
        return null;
    }

    if (key.includes('\\')) {
        return null;
    }

    const segments = key.split('/');
    if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
        return null;
    }

    return key;
}

function assertAdminToken(request: Request): void {
    const configuredToken = config.admin.apiToken;
    if (!configuredToken) {
        throw new UnauthorizedError('Admin API token is not configured.');
    }

    const authorization = request.headers.get('authorization') ?? '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
    if (!token || token !== configuredToken) {
        throw new UnauthorizedError(ERROR_MESSAGES.TOKEN_INVALID_OR_EXPIRED);
    }
}

async function mediaResponseFromR2Object(object: R2ObjectLike): Promise<Response | null> {
    const body = object.body ?? null;
    if (body) {
        return new Response(body, {
            status: HTTP_STATUS.OK,
            headers: {
                'content-type': object.httpMetadata?.contentType ?? 'application/octet-stream',
                'cache-control': 'public, max-age=31536000, immutable',
            },
        });
    }

    if (typeof object.arrayBuffer === 'function') {
        return new Response(await object.arrayBuffer(), {
            status: HTTP_STATUS.OK,
            headers: {
                'content-type': object.httpMetadata?.contentType ?? 'application/octet-stream',
                'cache-control': 'public, max-age=31536000, immutable',
            },
        });
    }

    return null;
}

export async function handleScheduledInstagramSync(env: WorkerEnv): Promise<void> {
    initializeRuntime(env);
    await instagramGalleryService.runScheduledSync();
}

export async function handleApiRequest(
    request: Request,
    env: WorkerEnv,
): Promise<Response> {
    initializeRuntime(env);

    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    const path = parsePath(url);

    try {
        if (method === 'GET' && path === '/health') {
            return json({ status: 'ok', timestamp: new Date().toISOString() });
        }

        if (method === 'GET' && path === '/api/openapi.json') {
            return json(openApiSpec);
        }

        if (method === 'POST' && path === '/api/auth/register') {
            const authService = new AuthService();
            const parsed = registerSchema.safeParse(await parseJsonBody(request));
            if (!parsed.success) {
                return validationErrorResponse(toValidationIssues(parsed.error));
            }

            const result = await authService.register(parsed.data);
            const response = apiSuccessResponseSchema(authPayloadSchema).parse({ success: true, data: result });
            return json(response, HTTP_STATUS.CREATED);
        }

        if (method === 'POST' && path === '/api/auth/login') {
            const authService = new AuthService();
            const parsed = loginSchema.safeParse(await parseJsonBody(request));
            if (!parsed.success) {
                return validationErrorResponse(toValidationIssues(parsed.error));
            }

            const result = await authService.login(parsed.data);
            const response = apiSuccessResponseSchema(authPayloadSchema).parse({ success: true, data: result });
            return json(response);
        }

        if (method === 'POST' && path === '/api/auth/google') {
            const authService = new AuthService();
            const parsed = googleLoginSchema.safeParse(await parseJsonBody(request));
            if (!parsed.success) {
                return validationErrorResponse(toValidationIssues(parsed.error));
            }

            const result = await authService.googleLogin(parsed.data);
            const response = apiSuccessResponseSchema(authPayloadSchema).parse({ success: true, data: result });
            return json(response);
        }

        if (method === 'GET' && path === '/api/flashes') {
            const query = flashListQuerySchema.safeParse({
                theme: url.searchParams.get('theme') ?? undefined,
            });
            if (!query.success) {
                return validationErrorResponse(toValidationIssues(query.error));
            }

            const flashes = await flashService.list(query.data.theme);
            const response = apiSuccessResponseSchema(flashListSchema).parse({
                success: true,
                data: flashes,
            });
            return json(response);
        }

        const mediaMatch = path.match(/^\/api\/media\/(.+)$/);
        if (method === 'GET' && mediaMatch) {
            const mediaKey = normalizeMediaKey(decodeURIComponent(mediaMatch[1]));
            if (!env.MINELI_MEDIA || !mediaKey) {
                return json({ success: false, error: 'Media not found' }, HTTP_STATUS.NOT_FOUND);
            }

            const object = await env.MINELI_MEDIA.get(mediaKey);
            if (!object) {
                return json({ success: false, error: 'Media not found' }, HTTP_STATUS.NOT_FOUND);
            }

            const response = await mediaResponseFromR2Object(object);
            if (!response) {
                return json({ success: false, error: 'Media not found' }, HTTP_STATUS.NOT_FOUND);
            }
            return response;
        }

        const flashRequestMatch = path.match(/^\/api\/flashes\/([^/]+)\/request$/);
        if (method === 'POST' && flashRequestMatch) {
            const flashId = decodeURIComponent(flashRequestMatch[1]);
            const parsed = flashRequestSchema.safeParse(await parseJsonBody(request));
            if (!parsed.success) {
                return validationErrorResponse(toValidationIssues(parsed.error));
            }

            await flashService.requestFlash(flashId, parsed.data);
            const response = apiSuccessResponseSchema(z.object({ delivered: z.literal(true) })).parse({
                success: true,
                data: { delivered: true },
            });
            return json(response);
        }

        if (method === 'GET' && path === '/api/instagram-gallery') {
            const response = apiSuccessResponseSchema(instagramGalleryListSchema).parse({
                success: true,
                data: await instagramGalleryService.listCached(),
            });
            return json(response);
        }

        if (method === 'POST' && path === '/api/instagram-gallery/admin/import-snapshot') {
            assertAdminToken(request);

            const parsed = instagramGalleryImportSnapshotRequestSchema.safeParse(await parseJsonBody(request));
            if (!parsed.success) {
                return validationErrorResponse(toValidationIssues(parsed.error));
            }

            const importResult = await instagramGalleryService.importSnapshot(parsed.data.snapshotId);
            const response = apiSuccessResponseSchema(instagramGalleryImportSnapshotResponseSchema).parse({
                success: true,
                data: importResult,
            });
            return json(response);
        }

        if (method === 'GET' && path === '/api/google-place-reviews') {
            const response = apiSuccessResponseSchema(googlePlaceReviewsPayloadSchema).parse({
                success: true,
                data: await googlePlaceReviewsService.list(),
            });
            return json(response);
        }

        if (method === 'POST' && path === '/api/booking/submit') {
            const parsedForm = await parseBookingForm(request);
            if (parsedForm instanceof Response) {
                return parsedForm;
            }

            await bookingService.forwardSubmission(parsedForm.payload, parsedForm.files);
            const response = apiSuccessResponseSchema(z.object({ delivered: z.literal(true) })).parse({
                success: true,
                data: { delivered: true },
            });
            return json(response);
        }

        return json(
            {
                success: false,
                error: 'Not found',
            },
            HTTP_STATUS.NOT_FOUND,
        );
    } catch (error) {
        if (error instanceof AppError) {
            return jsonError(error);
        }

        return json(
            {
                success: false,
                error: 'Internal server error',
            },
            HTTP_STATUS.INTERNAL_SERVER_ERROR,
        );
    }
}
