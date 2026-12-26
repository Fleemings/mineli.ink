import { Router, Request, Response, NextFunction } from 'express';
import {
    apiSuccessResponseSchema,
    HTTP_STATUS,
    ValidationFailedError,
    validationIssues,
    instagramGalleryListSchema,
    instagramGalleryImportSnapshotRequestSchema,
    instagramGalleryImportSnapshotResponseSchema,
} from '../contracts';
import { instagramGalleryService } from '../services/instagram-gallery/instagram-gallery.service';
import { assertAdminBearerToken } from '../utils/admin-token.util';

const router = Router();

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
        assertAdminBearerToken(req.headers.authorization);

        const parsed = instagramGalleryImportSnapshotRequestSchema.safeParse(req.body);
        if (!parsed.success) {
            throw new ValidationFailedError(validationIssues(parsed.error));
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
