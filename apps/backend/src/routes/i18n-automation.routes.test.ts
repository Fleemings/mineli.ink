import express from 'express';
import request from 'supertest';
import { ERROR_MESSAGES, HTTP_STATUS } from '../contracts';
import { httpErrorMiddleware } from '../middleware';

const triggerTermCreatedMock = jest.fn();
const adminApiTokenMock = jest.fn();

jest.mock('../services/i18n-automation/i18n-automation.service', () => ({
    I18nAutomationService: jest.fn().mockImplementation(() => ({
        triggerTermCreated: triggerTermCreatedMock,
    })),
}));

jest.mock('../config', () => ({
    config: {
        admin: {
            get apiToken() {
                return adminApiTokenMock();
            },
        },
    },
}));

import i18nAutomationRoutes from './i18n-automation.routes';

describe('i18n automation routes', () => {
    const app = express();
    app.use(express.json());
    app.use('/api/automation/i18n', i18nAutomationRoutes);
    app.use(httpErrorMiddleware);

    beforeEach(() => {
        triggerTermCreatedMock.mockReset();
        adminApiTokenMock.mockReset();
        adminApiTokenMock.mockReturnValue('admin-secret');
    });

    it('dispatches automation for a valid admin request', async () => {
        triggerTermCreatedMock.mockResolvedValue(undefined);

        const response = await request(app)
            .post('/api/automation/i18n/entries')
            .set('authorization', 'Bearer admin-secret')
            .send({
                entityType: 'sub-category',
                value: 'Botanica',
                sourceLocale: 'pt-BR',
            });

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(response.body).toEqual({ success: true, data: { dispatched: true } });
        expect(triggerTermCreatedMock).toHaveBeenCalledWith({
            entityType: 'sub-category',
            value: 'Botanica',
            sourceLocale: 'pt-BR',
        });
    });

    it('returns unauthorized for missing or invalid admin token', async () => {
        const response = await request(app)
            .post('/api/automation/i18n/entries')
            .send({
                entityType: 'category',
                value: 'Floral',
            });

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(response.body).toEqual({
            success: false,
            code: 'TOKEN_INVALID_OR_EXPIRED',
            message: ERROR_MESSAGES.TOKEN_INVALID_OR_EXPIRED,
        });
    });
});
