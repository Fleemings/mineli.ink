import { handleApiRequest, type WorkerEnv } from '../backend/src/worker-app';

export default {
    async fetch(request: Request, env: WorkerEnv, context: { waitUntil(promise: Promise<void>): void }): Promise<Response> {
        const url = new URL(request.url);

        if (url.pathname === '/health' || url.pathname.startsWith('/api/')) {
            return handleApiRequest(request, env, (promise) => context.waitUntil(promise));
        }

        return env.ASSETS.fetch(request);
    },
};
