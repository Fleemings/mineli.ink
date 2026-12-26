import { Router, Response, NextFunction } from 'express';
import { API_ERROR_CODES } from '@mineli-ink/shared';
import { apiSuccessResponseSchema, HTTP_STATUS, UnauthorizedError, upsertOrderSchema, userOrderListSchema } from '../contracts';
import { authMiddleware, authorizeRoles, validate, type AuthenticatedRequest } from '../middleware';
import { OrderService } from '../services/order/order.service';

const router = Router();
const orderService = new OrderService();

router.get(
    '/',
    authMiddleware,
    authorizeRoles('client', 'admin'),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = req.user?.userId;
            if (!userId) {
                throw new UnauthorizedError('Token is invalid or expired', API_ERROR_CODES.TOKEN_INVALID_OR_EXPIRED);
            }

            const orders = await orderService.listForUser(userId);
            const response = apiSuccessResponseSchema(userOrderListSchema).parse({
                success: true,
                data: orders,
            });
            res.status(HTTP_STATUS.OK).json(response);
        } catch (error) {
            next(error);
        }
    },
);

router.post(
    '/',
    authMiddleware,
    authorizeRoles('client', 'admin'),
    validate(upsertOrderSchema),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = req.user?.userId;
            if (!userId) {
                throw new UnauthorizedError('Token is invalid or expired', API_ERROR_CODES.TOKEN_INVALID_OR_EXPIRED);
            }

            const payload = upsertOrderSchema.parse(req.body);
            await orderService.upsertForUser(userId, payload.productId, payload.intent);
            res.status(HTTP_STATUS.OK).json({
                success: true,
                data: { saved: true },
            });
        } catch (error) {
            next(error);
        }
    },
);

export default router;
