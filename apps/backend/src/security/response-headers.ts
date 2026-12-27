const SECURITY_HEADERS: ReadonlyArray<readonly [string, string]> = [
    ['X-Content-Type-Options', 'nosniff'],
    ['X-Frame-Options', 'DENY'],
    ['Cross-Origin-Opener-Policy', 'same-origin-allow-popups'],
    ['Referrer-Policy', 'strict-origin-when-cross-origin'],
    ['Permissions-Policy', 'camera=(), geolocation=(), microphone=()'],
];

export function withSecurityHeaders(response: Response, isHttps: boolean): Response {
    const headers = new Headers(response.headers);
    for (const [name, value] of SECURITY_HEADERS) {
        headers.set(name, value);
    }

    if (isHttps) {
        headers.set('Strict-Transport-Security', 'max-age=31536000');
    }

    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}
