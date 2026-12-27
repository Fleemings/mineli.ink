import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config';
import routes from './routes';
import { getPrismaClient } from './database/prisma';
import { assertSchemaReady } from './database/schema-readiness';
import { httpErrorMiddleware } from './middleware';
import { openApiSpec } from './openapi/spec';
import { logger } from './utils/logger';
import { instagramGalleryService } from './services/instagram-gallery/instagram-gallery.service';
import { AppError, HTTP_STATUS } from './contracts';
import { API_ERROR_CODES } from '@mineli-ink/shared';
import { startRequestAuditCleanup } from './services/email/request-audit-retention';
import { authOriginMiddleware } from './middleware/auth-origin.middleware';

const app = express();
const prisma = getPrismaClient();
let stopAuditCleanup = () => {};

app.use(helmet({ crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' } }));
app.use(cors({ origin: config.cors.origin, credentials: true }));
app.use('/api', authOriginMiddleware);
app.use(express.json());

app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/openapi.json', (_req, res) => {
    res.json(openApiSpec);
});

app.use('/api', routes);
app.use('/api', (_req, _res, next) => {
    next(new AppError(HTTP_STATUS.NOT_FOUND, 'Not found', API_ERROR_CODES.ROUTE_NOT_FOUND));
});
app.use(httpErrorMiddleware);

async function bootstrap() {
    try {
        await prisma.$connect();
        logger.info('Connected to Prisma datasource');
        await assertSchemaReady(prisma);
        logger.info('Prisma datasource schema is ready');
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        logger.error('Prisma datasource initialization error', { message });
        process.exit(1);
    }

    app.listen(config.port, () => {
        logger.info('Backend started', { port: config.port });
    });

    stopAuditCleanup = startRequestAuditCleanup();
    await instagramGalleryService.ensureInitialized();
    instagramGalleryService.startWeeklySyncJob();
}

void bootstrap();

process.on('SIGTERM', async () => {
    stopAuditCleanup();
    instagramGalleryService.stopWeeklySyncJob();
    await prisma.$disconnect();
    process.exit(0);
});

process.on('SIGINT', async () => {
    stopAuditCleanup();
    instagramGalleryService.stopWeeklySyncJob();
    await prisma.$disconnect();
    process.exit(0);
});

export default app;
