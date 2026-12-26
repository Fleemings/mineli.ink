import { config } from '../../config';
import { API_ERROR_CODES } from '@mineli-ink/shared';
import { AppError, HTTP_STATUS, type I18nAutomationTriggerPayload, ERROR_MESSAGES } from '../../contracts';
import { logger } from '../../utils/logger';

type DispatchPayload = I18nAutomationTriggerPayload & {
    triggeredAt: string;
};

export class I18nAutomationService {
    async triggerTermCreated(payload: I18nAutomationTriggerPayload): Promise<void> {
        const repository = config.github.repository;
        const token = config.github.dispatchToken;

        if (!token) {
            throw new AppError(HTTP_STATUS.SERVICE_UNAVAILABLE, 'Translation automation is unavailable.', API_ERROR_CODES.I18N_AUTOMATION_NOT_CONFIGURED);
        }

        const url = `https://api.github.com/repos/${repository}/dispatches`;
        const requestBody = {
            event_type: config.github.dispatchEventType,
            client_payload: {
                ...payload,
                triggeredAt: new Date().toISOString(),
            } satisfies DispatchPayload,
        };

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'accept': 'application/vnd.github+json',
                'authorization': `Bearer ${token}`,
                'content-type': 'application/json',
                'user-agent': 'mineli-ink-backend',
            },
            body: JSON.stringify(requestBody),
        });

        if (response.status !== 204) {
            const body = await response.text();
            logger.error('Failed to dispatch i18n automation workflow', {
                status: response.status,
                repository,
                body: body.slice(0, 500),
            });
            throw new AppError(HTTP_STATUS.SERVICE_UNAVAILABLE, ERROR_MESSAGES.I18N_AUTOMATION_DISPATCH_FAILED, API_ERROR_CODES.I18N_AUTOMATION_DISPATCH_FAILED);
        }
    }
}
