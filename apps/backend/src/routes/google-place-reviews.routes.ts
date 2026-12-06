import { NextFunction, Request, Response, Router } from 'express';
import {
    apiSuccessResponseSchema,
    googlePlaceReviewsPayloadSchema,
    HTTP_STATUS,
} from '../contracts';
import { googlePlaceReviewsService } from '../services/google-place-reviews/google-place-reviews.service';

const router = Router();

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const payload = await googlePlaceReviewsService.list();
        const response = apiSuccessResponseSchema(googlePlaceReviewsPayloadSchema).parse({
            success: true,
            data: payload,
        });
        res.status(HTTP_STATUS.OK).json(response);
    } catch (error) {
        next(error);
    }
});

export default router;
