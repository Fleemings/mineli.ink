import { Router, Request, Response, NextFunction } from 'express';
import { config } from '../config';
import { HTTP_STATUS } from '../contracts';
import { logger } from '../utils/logger';

const router = Router();
let missingR2OriginUrlLogged = false;

function normalizeMediaKey(rawKey: string): string | null {
    const key = rawKey.trim();
    if (!key || key.startsWith('/') || key.includes('\\')) {
        return null;
    }

    const segments = key.split('/');
    if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
        return null;
    }

    return key;
}

function toEncodedMediaPath(key: string): string {
    return key.split('/').map((segment) => encodeURIComponent(segment)).join('/');
}

router.get(/\/(.+)/, async (req: Request, res: Response, next: NextFunction) => {
    const rawPath = req.path.match(/^\/(.+)$/)?.[1];
    if (!rawPath) {
        return res.status(HTTP_STATUS.NOT_FOUND).json({ success: false, error: 'Media not found' });
    }

    const originUrl = config.r2.r2OriginUrl;
    if (!originUrl) {
        if (!missingR2OriginUrlLogged) {
            logger.warn('R2_ORIGIN_URL is not configured; /api/media cannot proxy images in Node runtime');
            missingR2OriginUrlLogged = true;
        }
        return res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({ success: false, error: 'Media service unavailable' });
    }

    let decodedPath: string;
    try {
        decodedPath = decodeURIComponent(rawPath);
    } catch {
        return res.status(HTTP_STATUS.NOT_FOUND).json({ success: false, error: 'Media not found' });
    }

    const mediaKey = normalizeMediaKey(decodedPath);
    if (!mediaKey) {
        return res.status(HTTP_STATUS.NOT_FOUND).json({ success: false, error: 'Media not found' });
    }

    try {
        const upstream = await fetch(`${originUrl}/${toEncodedMediaPath(mediaKey)}`);
        if (!upstream.ok) {
            return res.status(HTTP_STATUS.NOT_FOUND).json({ success: false, error: 'Media not found' });
        }

        const contentType = upstream.headers.get('content-type') ?? 'application/octet-stream';
        if (!contentType.toLowerCase().startsWith('image/')) {
            return res.status(HTTP_STATUS.NOT_FOUND).json({ success: false, error: 'Media not found' });
        }

        const cacheControl = upstream.headers.get('cache-control') ?? 'public, max-age=31536000, immutable';
        const payload = Buffer.from(await upstream.arrayBuffer());

        res.setHeader('content-type', contentType);
        res.setHeader('cache-control', cacheControl);
        return res.status(HTTP_STATUS.OK).send(payload);
    } catch (error) {
        logger.warn('Failed to proxy media request', {
            path: mediaKey,
            message: error instanceof Error ? error.message : 'Unknown error',
        });
        return next(error);
    }
});

export default router;
