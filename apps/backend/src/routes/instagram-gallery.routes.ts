import { Router, Request, Response, NextFunction } from 'express';
import {
    apiSuccessResponseSchema,
    HTTP_STATUS,
    instagramGalleryListSchema,
} from '../contracts';
import { instagramGalleryService } from '../services/instagram-gallery/instagram-gallery.service';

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

export default router;
