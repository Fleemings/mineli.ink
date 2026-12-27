import { withSecurityHeaders } from './response-headers';

describe('withSecurityHeaders', () => {
    it('adds security headers and preserves the response', async () => {
        const response = withSecurityHeaders(
            new Response('body', {
                status: 201,
                headers: { 'content-type': 'text/plain', 'set-cookie': 'mineli_session=test; HttpOnly; Secure' },
            }),
            true,
        );

        expect(response.status).toBe(201);
        expect(response.headers.get('content-type')).toBe('text/plain');
        expect(response.headers.get('set-cookie')).toBe('mineli_session=test; HttpOnly; Secure');
        expect(response.headers.get('x-content-type-options')).toBe('nosniff');
        expect(response.headers.get('x-frame-options')).toBe('DENY');
        expect(response.headers.get('cross-origin-opener-policy')).toBe('same-origin-allow-popups');
        expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
        expect(response.headers.get('permissions-policy')).toBe('camera=(), geolocation=(), microphone=()');
        expect(response.headers.get('strict-transport-security')).toBe('max-age=31536000');
        await expect(response.text()).resolves.toBe('body');
    });

    it('does not enable HSTS for non-HTTPS requests', () => {
        const response = withSecurityHeaders(new Response(null), false);

        expect(response.headers.get('strict-transport-security')).toBeNull();
        expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    });
});
