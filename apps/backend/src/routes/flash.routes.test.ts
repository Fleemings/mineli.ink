import express from 'express';
import request from 'supertest';
import { httpErrorMiddleware } from '../middleware';

const list = jest.fn();
const listSubCategories = jest.fn();

jest.mock('../services/flash/flash.service', () => ({
    FlashService: jest.fn().mockImplementation(() => ({ list, listSubCategories })),
}));

import flashRoutes from './flash.routes';

describe('flash subcategory routes', () => {
    const app = express();
    app.use('/api/flashes', flashRoutes);
    app.use(httpErrorMiddleware);

    beforeEach(() => {
        list.mockReset().mockResolvedValue([]);
        listSubCategories.mockReset().mockResolvedValue(['Nature']);
    });

    it('lists subcategories and filters by the new query parameter', async () => {
        expect((await request(app).get('/api/flashes/sub-categories')).body.data).toEqual(['Nature']);
        expect((await request(app).get('/api/flashes?subCategory=Nature')).status).toBe(200);
        expect(list).toHaveBeenCalledWith('Nature');
    });

    it('rejects the former query and route', async () => {
        expect((await request(app).get('/api/flashes?theme=Nature')).status).toBe(400);
        expect((await request(app).get('/api/flashes/themes')).status).toBe(404);
        expect(list).not.toHaveBeenCalled();
    });
});
