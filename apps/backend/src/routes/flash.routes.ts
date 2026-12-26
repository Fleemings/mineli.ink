import { Router, Request, Response, NextFunction } from 'express';
import {
    apiSuccessResponseSchema,
    flashListQuerySchema,
    flashListSchema,
    flashRequestSchema,
    flashSubCategoryListSchema,
    HTTP_STATUS,
    ValidationFailedError,
    validationIssues,
} from '../contracts';
import { z } from 'zod';
import { validate } from '../middleware';
import { FlashService } from '../services/flash/flash.service';

const router = Router();
const flashService = new FlashService();

router.get('/sub-categories', async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const subCategories = await flashService.listSubCategories();
        const response = apiSuccessResponseSchema(flashSubCategoryListSchema).parse({
            success: true,
            data: subCategories,
        });
        res.status(HTTP_STATUS.OK).json(response);
    } catch (err) {
        next(err);
    }
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const parsed = flashListQuerySchema.safeParse(req.query);
        if (!parsed.success) {
            throw new ValidationFailedError(validationIssues(parsed.error));
        }
        const query = parsed.data;
        const flashes = await flashService.list(query.subCategory);
        const response = apiSuccessResponseSchema(flashListSchema).parse({
            success: true,
            data: flashes,
        });
        res.status(HTTP_STATUS.OK).json(response);
    } catch (err) {
        next(err);
    }
});

router.post(
    '/:flashId/request',
    validate(flashRequestSchema),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            await flashService.requestFlash(String(req.params.flashId), req.body);
            const response = apiSuccessResponseSchema(z.object({ delivered: z.literal(true) })).parse({
                success: true,
                data: { delivered: true },
            });
            res.status(HTTP_STATUS.OK).json(response);
        } catch (err) {
            next(err);
        }
    },
);

export default router;
