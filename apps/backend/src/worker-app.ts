import {
    apiSuccessResponseSchema,
    authSessionSchema,
    authUserSchema,
    bookingSubmitSchema,
    BOOKING_ACCEPTED_IMAGE_MIME_TYPES,
    BOOKING_MAX_FILE_SIZE_BYTES,
    BOOKING_MAX_REFERENCE_IMAGES,
    BOOKING_MIN_REFERENCE_IMAGES,
    flashListSchema,
    flashListQuerySchema,
    flashRequestSchema,
    flashSubCategoryListSchema,
    googleLoginSchema,
    googleAuthConfigSchema,
    googlePlaceReviewsPayloadSchema,
    HTTP_STATUS,
    ERROR_MESSAGES,
    instagramGalleryListSchema,
    instagramGalleryImportSnapshotRequestSchema,
    instagramGalleryImportSnapshotResponseSchema,
    i18nAutomationTriggerSchema,
    i18nAutomationTriggerResponseSchema,
    loginSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    registerSchema,
    upsertOrderSchema,
    userOrderListSchema,
    UnauthorizedError,
    ValidationFailedError,
    jwtPayloadSchema,
    type ValidationError,
    validationIssues,
    toApiErrorResponse,
    AppError,
    categoryListSchema,
    categorySchema,
    createCategorySchema,
    createSubCategorySchema,
    productAdminListSchema,
    PRODUCT_IMAGE_MAX_SIZE_BYTES,
    upsertProductAdminSchema,
    uploadedProductImageSchema,
    type AuthResponse,
} from './contracts';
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
import jwt from 'jsonwebtoken';
import { OrderService } from './services/order/order.service';
import { PrismaUserRepository } from './repositories/user.repository';
import { logger } from './utils/logger';
import { I18nAutomationService } from './services/i18n-automation/i18n-automation.service';
import { assertAdminBearerToken } from './utils/admin-token.util';
import { extractBearerToken } from './utils/auth-header.util';
import { AdminBoardService } from './services/admin-board/admin-board.service';
import { API_ERROR_CODES, VALIDATION_ERROR_CODES } from '@mineli-ink/shared';
import { runRequestAuditCleanup } from './services/email/request-audit-retention';
import { assertTrustedOrigin, expiredSessionCookie, readAuthCookie, requiresOriginCheck, sessionCookie } from './utils/auth-cookie.util';
import { assertUserRole } from './utils/authorization.util';
import type { D1ProductDatabase } from './repositories/d1-product.repository';

type D1LikeDatabase = D1ProductDatabase;

export type WorkerEnv = AppRuntimeEnv & {
    MINELI_DB?: D1LikeDatabase;
    MINELI_MEDIA?: R2BucketLike;
    ASSETS: {
        fetch: (request: Request) => Promise<Response>;
    };
};

const flashService = new FlashService();
const bookingService = new BookingService();
const orderService = new OrderService();
const userRepository = new PrismaUserRepository();
const authService = new AuthService();
const i18nAutomationService = new I18nAutomationService();
const adminBoardService = new AdminBoardService();

const deliveredResponseSchema = z.object({ delivered: z.literal(true) });
const savedResponseSchema = z.object({ saved: z.literal(true) });

type RequestContext = {
    request: Request;
    env: WorkerEnv;
    url: URL;
    path: string;
};

type ExactRoute = {
    method: string;
    path: string;
    handler: (context: RequestContext) => Promise<Response>;
};

type PatternRoute = {
    method: string;
    pattern: RegExp;
    handler: (context: RequestContext, match: RegExpMatchArray) => Promise<Response>;
};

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
    return json(toApiErrorResponse(error), error.statusCode);
}

function validationErrorResponse(issues: ValidationError[]): Response {
    return jsonError(new ValidationFailedError(issues));
}

async function parseJsonBody(request: Request): Promise<unknown> {
    try {
        return await request.json();
    } catch {
        throw new ValidationFailedError([{ field: 'body', code: VALIDATION_ERROR_CODES.INVALID_JSON, message: 'Invalid JSON body.' }]);
    }
}

async function parseFormData(request: Request): Promise<FormData> {
    try {
        return await request.formData();
    } catch {
        throw new ValidationFailedError([
            { field: 'files', code: VALIDATION_ERROR_CODES.FILE_UPLOAD_INVALID, message: 'Invalid form data.' },
        ]);
    }
}

function decodeRequestPathSegment(value: string): string {
    try {
        return decodeURIComponent(value);
    } catch (error) {
        if (!(error instanceof URIError)) {
            throw error;
        }
        throw new ValidationFailedError([
            { field: 'path', code: VALIDATION_ERROR_CODES.INVALID_FORMAT, message: 'Invalid request path.' },
        ]);
    }
}

function bookingFields(formData: FormData): Record<string, FormDataEntryValue | FormDataEntryValue[]> {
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
    return body;
}

async function parseBookingForm(request: Request): Promise<{
    payload: z.infer<typeof bookingSubmitSchema>;
    files: { referenceImages: UploadedFile[]; placementPhoto?: UploadedFile };
} | Response> {
    const formData = await parseFormData(request);
    const body = bookingFields(formData);

    const referenceFileEntries = formData.getAll('referenceImages');
    const referenceFileCandidates = referenceFileEntries.filter((entry): entry is File => entry instanceof File);

    if (
        referenceFileCandidates.length < BOOKING_MIN_REFERENCE_IMAGES ||
        referenceFileCandidates.length > BOOKING_MAX_REFERENCE_IMAGES
    ) {
        return validationErrorResponse([
            {
                field: 'referenceImages',
                code: VALIDATION_ERROR_CODES.FILE_COUNT_INVALID,
                message: `Must upload between ${BOOKING_MIN_REFERENCE_IMAGES} and ${BOOKING_MAX_REFERENCE_IMAGES} reference images.`,
            },
        ]);
    }

    const placementEntry = formData.get('placementPhoto');
    if (formData.getAll('placementPhoto').length > 1) {
        return validationErrorResponse([
            { field: 'placementPhoto', code: VALIDATION_ERROR_CODES.FILE_COUNT_INVALID, message: 'Too many files.' },
        ]);
    }
    const placementFile = placementEntry instanceof File ? placementEntry : undefined;

    const allFiles = [...referenceFileCandidates, ...(placementFile ? [placementFile] : [])];
    for (const file of allFiles) {
        if (file.size > BOOKING_MAX_FILE_SIZE_BYTES) {
            return validationErrorResponse([
                { field: 'files', code: VALIDATION_ERROR_CODES.FILE_TOO_LARGE, message: `File exceeds the ${BOOKING_MAX_FILE_SIZE_BYTES} bytes limit.` },
            ]);
        }

        if (!BOOKING_ACCEPTED_IMAGE_MIME_TYPES.has(file.type)) {
            return validationErrorResponse([
                { field: 'files', code: VALIDATION_ERROR_CODES.FILE_TYPE_INVALID, message: 'File type is not supported.' },
            ]);
        }
    }

    const parsedPayload = bookingSubmitSchema.safeParse(body);
    if (!parsedPayload.success) {
        return validationErrorResponse(validationIssues(parsedPayload.error));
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

function getAuthenticatedClaims(request: Request) {
    const token = extractBearerToken(request.headers.get('authorization')) ?? readAuthCookie(request.headers.get('cookie'));
    if (!token) {
        throw new UnauthorizedError(ERROR_MESSAGES.TOKEN_NOT_PROVIDED, API_ERROR_CODES.TOKEN_NOT_PROVIDED);
    }
    let decoded: unknown;
    try {
        decoded = jwt.verify(token, config.jwt.secret);
    } catch {
        throw new UnauthorizedError(ERROR_MESSAGES.TOKEN_INVALID_OR_EXPIRED, API_ERROR_CODES.TOKEN_INVALID_OR_EXPIRED);
    }

    const parsed = jwtPayloadSchema.safeParse(decoded);
    if (!parsed.success) {
        throw new UnauthorizedError(ERROR_MESSAGES.TOKEN_INVALID_PAYLOAD, API_ERROR_CODES.TOKEN_INVALID_PAYLOAD);
    }
    return parsed.data;
}

async function assertAdminAuthenticated(request: Request): Promise<void> {
    const claims = getAuthenticatedClaims(request);
    await assertUserRole(claims.userId, ['admin']);
}

function parseWithSchema<TSchema extends z.ZodType>(schema: TSchema, value: unknown): z.infer<TSchema> {
    const parsed = schema.safeParse(value);
    if (!parsed.success) {
        throw new ValidationFailedError(validationIssues(parsed.error));
    }

    return parsed.data;
}

async function parseBodyWithSchema<TSchema extends z.ZodType>(request: Request, schema: TSchema): Promise<z.infer<TSchema>> {
    const body = await parseJsonBody(request);
    return parseWithSchema(schema, body);
}

function success<TSchema extends z.ZodType>(
    schema: TSchema,
    data: z.infer<TSchema>,
    status: number = HTTP_STATUS.OK,
): Response {
    const response = apiSuccessResponseSchema(schema).parse({
        success: true,
        data,
    });
    return json(response, status);
}

function sessionResponse(request: Request, result: AuthResponse, status: number = HTTP_STATUS.OK): Response {
    const response = success(authSessionSchema, { user: result.user }, status);
    response.headers.set('set-cookie', sessionCookie(result.token, new URL(request.url).protocol === 'https:'));
    response.headers.set('cache-control', 'no-store');
    return response;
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

export async function handleScheduledRequestAuditCleanup(env: WorkerEnv): Promise<void> {
    initializeRuntime(env);
    await runRequestAuditCleanup();
}

const exactRoutes: ExactRoute[] = [
    {
        method: 'GET',
        path: '/health',
        handler: async () => json({ status: 'ok', timestamp: new Date().toISOString() }),
    },
    {
        method: 'GET',
        path: '/api/openapi.json',
        handler: async () => json(openApiSpec),
    },
    {
        method: 'POST',
        path: '/api/auth/register',
        handler: async ({ request }) => {
            const payload = await parseBodyWithSchema(request, registerSchema);
            const data = await authService.register(payload);
            return sessionResponse(request, data, HTTP_STATUS.CREATED);
        },
    },
    {
        method: 'POST',
        path: '/api/auth/login',
        handler: async ({ request }) => {
            const payload = await parseBodyWithSchema(request, loginSchema);
            const data = await authService.login(payload);
            return sessionResponse(request, data);
        },
    },
    {
        method: 'POST',
        path: '/api/auth/google',
        handler: async ({ request }) => {
            const payload = await parseBodyWithSchema(request, googleLoginSchema);
            const data = await authService.googleLogin(payload);
            return sessionResponse(request, data);
        },
    },
    {
        method: 'GET',
        path: '/api/auth/google/config',
        handler: async () => {
            const response = success(googleAuthConfigSchema, authService.getGoogleAuthConfig());
            response.headers.set('cache-control', 'no-store');
            return response;
        },
    },
    {
        method: 'POST',
        path: '/api/auth/forgot-password',
        handler: async ({ request }) => {
            const payload = await parseBodyWithSchema(request, forgotPasswordSchema);
            const data = await authService.forgotPassword(payload);
            return json({ success: true, data });
        },
    },
    {
        method: 'POST',
        path: '/api/auth/reset-password',
        handler: async ({ request }) => {
            const payload = await parseBodyWithSchema(request, resetPasswordSchema);
            const data = await authService.resetPassword(payload);
            return sessionResponse(request, data);
        },
    },
    {
        method: 'POST',
        path: '/api/auth/logout',
        handler: async ({ request }) => {
            const response = json({ success: true, data: { loggedOut: true } });
            response.headers.set('set-cookie', expiredSessionCookie(new URL(request.url).protocol === 'https:'));
            response.headers.set('cache-control', 'no-store');
            return response;
        },
    },
    {
        method: 'GET',
        path: '/api/auth/user',
        handler: async ({ request }) => {
            const claims = getAuthenticatedClaims(request);
            const user = await userRepository.findById(getPrismaClient(), claims.userId);
            if (!user) {
                throw new UnauthorizedError(ERROR_MESSAGES.TOKEN_INVALID_OR_EXPIRED, API_ERROR_CODES.TOKEN_INVALID_OR_EXPIRED);
            }

            const response = success(authUserSchema, {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                phoneNumber: user.phoneNumber,
            });
            response.headers.set('cache-control', 'no-store');
            return response;
        },
    },
    {
        method: 'GET',
        path: '/api/orders',
        handler: async ({ request }) => {
            const claims = getAuthenticatedClaims(request);
            const orders = await orderService.listForUser(claims.userId);
            return success(userOrderListSchema, orders);
        },
    },
    {
        method: 'POST',
        path: '/api/orders',
        handler: async ({ request }) => {
            const claims = getAuthenticatedClaims(request);
            const payload = await parseBodyWithSchema(request, upsertOrderSchema);
            await orderService.upsertForUser(claims.userId, payload.productId, payload.intent);
            return success(savedResponseSchema, { saved: true });
        },
    },
    {
        method: 'GET',
        path: '/api/flashes/sub-categories',
        handler: async () => {
            const subCategories = await flashService.listSubCategories();
            return success(flashSubCategoryListSchema, [...subCategories]);
        },
    },
    {
        method: 'GET',
        path: '/api/admin/board/products',
        handler: async ({ request }) => {
            await assertAdminAuthenticated(request);
            const products = await adminBoardService.listProducts();
            return success(productAdminListSchema, products);
        },
    },
    {
        method: 'POST',
        path: '/api/admin/board/products',
        handler: async ({ request, env }) => {
            await assertAdminAuthenticated(request);
            const payload = await parseBodyWithSchema(request, upsertProductAdminSchema);
            await adminBoardService.createProduct(payload, env.MINELI_DB);
            return success(savedResponseSchema, { saved: true });
        },
    },
    {
        method: 'GET',
        path: '/api/admin/board/categories',
        handler: async ({ request }) => {
            await assertAdminAuthenticated(request);
            const categories = await adminBoardService.listCategories();
            return success(categoryListSchema, categories);
        },
    },
    {
        method: 'POST',
        path: '/api/admin/board/categories',
        handler: async ({ request }) => {
            await assertAdminAuthenticated(request);
            const payload = await parseBodyWithSchema(request, createCategorySchema);
            const created = await adminBoardService.createCategory(payload);
            return success(categorySchema, created);
        },
    },
    {
        method: 'GET',
        path: '/api/admin/board/sub-categories',
        handler: async ({ request }) => {
            await assertAdminAuthenticated(request);
            const subCategories = await adminBoardService.listSubCategories();
            return success(z.array(z.string().min(1)), subCategories);
        },
    },
    {
        method: 'POST',
        path: '/api/admin/board/sub-categories',
        handler: async ({ request }) => {
            await assertAdminAuthenticated(request);
            const payload = await parseBodyWithSchema(request, createSubCategorySchema);
            const created = await adminBoardService.createSubCategory(payload);
            return success(z.object({ id: z.string().min(1), name: z.string().min(1) }), created);
        },
    },
    {
        method: 'GET',
        path: '/api/flashes',
        handler: async ({ url }) => {
            const params = new Map<string, string | string[]>();
            url.searchParams.forEach((value, key) => {
                const previous = params.get(key);
                if (previous === undefined) {
                    params.set(key, value);
                    return;
                }
                params.set(key, Array.isArray(previous) ? [...previous, value] : [previous, value]);
            });
            const query = parseWithSchema(flashListQuerySchema, Object.fromEntries(params));
            const flashes = await flashService.list(query.subCategory);
            return success(flashListSchema, [...flashes]);
        },
    },
    {
        method: 'POST',
        path: '/api/automation/i18n/entries',
        handler: async ({ request }) => {
            assertAdminBearerToken(request.headers.get('authorization'));
            const payload = await parseBodyWithSchema(request, i18nAutomationTriggerSchema);
            await i18nAutomationService.triggerTermCreated(payload);
            return success(i18nAutomationTriggerResponseSchema, { dispatched: true });
        },
    },
    {
        method: 'GET',
        path: '/api/instagram-gallery',
        handler: async () => {
            const data = await instagramGalleryService.listCached();
            return success(instagramGalleryListSchema, [...data]);
        },
    },
    {
        method: 'POST',
        path: '/api/instagram-gallery/admin/import-snapshot',
        handler: async ({ request }) => {
            assertAdminBearerToken(request.headers.get('authorization'));
            const payload = await parseBodyWithSchema(request, instagramGalleryImportSnapshotRequestSchema);
            const data = await instagramGalleryService.importSnapshot(payload.snapshotId);
            return success(instagramGalleryImportSnapshotResponseSchema, data);
        },
    },
    {
        method: 'GET',
        path: '/api/google-place-reviews',
        handler: async () => {
            const data = await googlePlaceReviewsService.list();
            return success(googlePlaceReviewsPayloadSchema, data);
        },
    },
    {
        method: 'POST',
        path: '/api/booking/submit',
        handler: async ({ request }) => {
            const parsedForm = await parseBookingForm(request);
            if (parsedForm instanceof Response) {
                return parsedForm;
            }

            await bookingService.forwardSubmission(parsedForm.payload, parsedForm.files);
            return success(deliveredResponseSchema, { delivered: true });
        },
    },
];

const patternRoutes: PatternRoute[] = [
    {
        method: 'PATCH',
        pattern: /^\/api\/admin\/board\/products\/([^/]+)$/,
        handler: async ({ request, env }, match) => {
            await assertAdminAuthenticated(request);
            const payload = await parseBodyWithSchema(request, upsertProductAdminSchema);
            await adminBoardService.updateProduct(decodeRequestPathSegment(match[1]), payload, env.MINELI_DB);
            return success(savedResponseSchema, { saved: true });
        },
    },
    {
        method: 'DELETE',
        pattern: /^\/api\/admin\/board\/products\/([^/]+)$/,
        handler: async ({ request }, match) => {
            await assertAdminAuthenticated(request);
            await adminBoardService.deleteProduct(decodeRequestPathSegment(match[1]));
            return success(z.object({ deleted: z.literal(true) }), { deleted: true });
        },
    },
    {
        method: 'POST',
        pattern: /^\/api\/admin\/board\/upload-image$/,
        handler: async ({ request, env }) => {
            await assertAdminAuthenticated(request);
            const formData = await parseFormData(request);
            const file = formData.get('file');
            const category = formData.get('category');
            if (!(file instanceof File)) {
                throw new ValidationFailedError([{ field: 'file', code: VALIDATION_ERROR_CODES.FILE_REQUIRED, message: 'File is required.' }]);
            }
            if (file.size > PRODUCT_IMAGE_MAX_SIZE_BYTES) {
                throw new ValidationFailedError([{ field: 'file', code: VALIDATION_ERROR_CODES.FILE_TOO_LARGE, message: 'Invalid file upload.' }]);
            }
            if (typeof category !== 'string' || !category.trim()) {
                throw new ValidationFailedError([{ field: 'category', code: VALIDATION_ERROR_CODES.INVALID_INPUT, message: 'Category is required.' }]);
            }

            const uploaded = await adminBoardService.uploadProductImage({
                category: category.trim(),
                fileName: file.name,
                contentType: file.type || 'application/octet-stream',
                bytes: new Uint8Array(await file.arrayBuffer()),
            }, env.MINELI_MEDIA);
            return success(uploadedProductImageSchema, uploaded);
        },
    },
    {
        method: 'GET',
        pattern: /^\/api\/media\/(.+)$/,
        handler: async ({ env }, match) => {
            const mediaKey = normalizeMediaKey(decodeRequestPathSegment(match[1]));
            if (!env.MINELI_MEDIA || !mediaKey) {
                return jsonError(new AppError(HTTP_STATUS.NOT_FOUND, 'Media not found', API_ERROR_CODES.MEDIA_NOT_FOUND));
            }

            const object = await env.MINELI_MEDIA.get(mediaKey);
            if (!object) {
                return jsonError(new AppError(HTTP_STATUS.NOT_FOUND, 'Media not found', API_ERROR_CODES.MEDIA_NOT_FOUND));
            }

            const response = await mediaResponseFromR2Object(object);
            if (!response) {
                return jsonError(new AppError(HTTP_STATUS.NOT_FOUND, 'Media not found', API_ERROR_CODES.MEDIA_NOT_FOUND));
            }

            return response;
        },
    },
    {
        method: 'POST',
        pattern: /^\/api\/flashes\/([^/]+)\/request$/,
        handler: async ({ request }, match) => {
            const flashId = decodeRequestPathSegment(match[1]);
            const payload = await parseBodyWithSchema(request, flashRequestSchema);
            await flashService.requestFlash(flashId, payload);
            return success(deliveredResponseSchema, { delivered: true });
        },
    },
];

async function dispatchRequest(context: RequestContext, method: string): Promise<Response> {
    const exactRoute = exactRoutes.find((route) => route.method === method && route.path === context.path);
    if (exactRoute) {
        return exactRoute.handler(context);
    }

    for (const route of patternRoutes) {
        if (route.method !== method) {
            continue;
        }

        const match = route.pattern.exec(context.path);
        if (match) {
            return route.handler(context, match);
        }
    }

    return jsonError(new AppError(HTTP_STATUS.NOT_FOUND, 'Not found', API_ERROR_CODES.ROUTE_NOT_FOUND));
}

export async function handleApiRequest(
    request: Request,
    env: WorkerEnv,
): Promise<Response> {
    try {
        initializeRuntime(env);
        const url = new URL(request.url);
        const method = request.method.toUpperCase();
        const path = parsePath(url);
        if (requiresOriginCheck(method, path, request.headers.get('cookie'))) {
            assertTrustedOrigin(request.headers.get('origin'), request.headers.get('referer'), url.origin);
        }
        return await dispatchRequest({ request, env, url, path }, method);
    } catch (error) {
        if (error instanceof AppError) {
            return jsonError(error);
        }

        logger.error('Unhandled Worker API error', {
            message: error instanceof Error ? error.message : 'Unknown error',
        });
        return jsonError(new AppError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'Internal server error', API_ERROR_CODES.INTERNAL_SERVER_ERROR));
    }
}
