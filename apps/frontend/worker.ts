import { handleApiRequest, handleScheduledInstagramSync, handleScheduledRequestAuditCleanup, type WorkerEnv } from '../backend/src/worker-app';
import { withSecurityHeaders } from '../backend/src/security/response-headers';

export default {
    async fetch(request: Request, env: WorkerEnv): Promise<Response> {
        const url = new URL(request.url);

        if (url.pathname === '/health' || url.pathname === '/api' || url.pathname.startsWith('/api/')) {
            const response = await handleApiRequest(request, env);
            return withSecurityHeaders(response, url.protocol === 'https:');
        }

        const response = await env.ASSETS.fetch(request);
        return withSecurityHeaders(response, url.protocol === 'https:');
    },

    async scheduled(_controller: unknown, env: WorkerEnv, context: { waitUntil(promise: Promise<void>): void }): Promise<void> {
        context.waitUntil(handleScheduledInstagramSync(env));
        context.waitUntil(handleScheduledRequestAuditCleanup(env));
    },
};
