import { handleApiRequest, type WorkerEnv } from '../backend/src/worker-app';

export default {
    async fetch(request: Request, env: WorkerEnv): Promise<Response> {
        const url = new URL(request.url);

        if (url.pathname === '/health' || url.pathname.startsWith('/api/')) {
            return handleApiRequest(request, env);
        }

        return env.ASSETS.fetch(request);
    },
};
