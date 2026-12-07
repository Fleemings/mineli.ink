import { Router, Request, Response, NextFunction } from 'express';
import {
    apiSuccessResponseSchema,
    ERROR_MESSAGES,
    HTTP_STATUS,
    UnauthorizedError,
    ValidationFailedError,
    instagramGalleryListSchema,
    instagramGalleryImportSnapshotRequestSchema,
    instagramGalleryImportSnapshotResponseSchema,
} from '../contracts';
import { instagramGalleryService } from '../services/instagram-gallery/instagram-gallery.service';
import { config } from '../config';

const router = Router();

function assertAdminToken(req: Request): void {
    const configuredToken = config.admin.apiToken;
    if (!configuredToken) {
        throw new UnauthorizedError('Admin API token is not configured.');
    }

    const authorization = req.headers.authorization;
    const token = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
    if (!token || token !== configuredToken) {
        throw new UnauthorizedError(ERROR_MESSAGES.TOKEN_INVALID_OR_EXPIRED);
    }
}

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
    try {
        await instagramGalleryService.ensureInitialized();

        const response = apiSuccessResponseSchema(instagramGalleryListSchema).parse({
            success: true,
            data: instagramGalleryService.list(),
        });
        res.status(HTTP_STATUS.OK).json(response);
    } catch (err) {
        next(err);
    }
});

router.post('/admin/import-snapshot', async (req: Request, res: Response, next: NextFunction) => {
    try {
        assertAdminToken(req);

        const parsed = instagramGalleryImportSnapshotRequestSchema.safeParse(req.body);
        if (!parsed.success) {
            throw new ValidationFailedError(
                parsed.error.issues.map((issue) => ({
                    field: issue.path.join('.'),
                    message: issue.message,
                })),
            );
        }

        const importResult = await instagramGalleryService.importSnapshot(parsed.data.snapshotId);
        const response = apiSuccessResponseSchema(instagramGalleryImportSnapshotResponseSchema).parse({
            success: true,
            data: importResult,
        });
        res.status(HTTP_STATUS.OK).json(response);
    } catch (err) {
        next(err);
    }
});

export default router;
