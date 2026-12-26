import { Router, Request, Response, NextFunction } from 'express';
import {
    apiSuccessResponseSchema,
    HTTP_STATUS,
    i18nAutomationTriggerResponseSchema,
    i18nAutomationTriggerSchema,
} from '../contracts';
import { I18nAutomationService } from '../services/i18n-automation/i18n-automation.service';
import { assertAdminBearerToken } from '../utils/admin-token.util';
import { validate } from '../middleware';

const router = Router();
const i18nAutomationService = new I18nAutomationService();

router.post('/entries', (req, _res, next) => {
    try {
        assertAdminBearerToken(req.headers.authorization);
        next();
    } catch (error) {
        next(error);
    }
}, validate(i18nAutomationTriggerSchema), async (req: Request, res: Response, next: NextFunction) => {
    try {
        const payload = i18nAutomationTriggerSchema.parse(req.body);
        await i18nAutomationService.triggerTermCreated(payload);

        const response = apiSuccessResponseSchema(i18nAutomationTriggerResponseSchema).parse({
            success: true,
            data: { dispatched: true },
        });
        res.status(HTTP_STATUS.OK).json(response);
    } catch (error) {
        next(error);
    }
});

export default router;
