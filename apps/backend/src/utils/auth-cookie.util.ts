import jwt from 'jsonwebtoken';
import { config } from '../config';
import { ForbiddenError } from '../contracts';

export const AUTH_COOKIE_NAME = 'mineli_session';

export function readAuthCookie(header: string | null | undefined): string | undefined {
    const cookies = (header ?? '').split(';');
    const matches = cookies
        .map((cookie) => cookie.trim())
        .filter((cookie) => cookie.startsWith(`${AUTH_COOKIE_NAME}=`));
    if (matches.length !== 1) return undefined;
    const value = matches[0].slice(AUTH_COOKIE_NAME.length + 1);
    return /^[A-Za-z0-9._-]+$/.test(value) ? value : undefined;
}

export function sessionCookie(token: string, secure: boolean): string {
    const payload = jwt.decode(token);
    if (!payload || typeof payload === 'string' || typeof payload.exp !== 'number') {
        throw new Error('Authentication token has no expiration.');
    }
    const maxAge = Math.max(0, Math.floor(payload.exp - Date.now() / 1000));
    return `${AUTH_COOKIE_NAME}=${token}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

export function expiredSessionCookie(secure: boolean): string {
    return `${AUTH_COOKIE_NAME}=; Path=/api; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;
}

export function assertTrustedOrigin(origin: string | null | undefined, referer: string | null | undefined, requestOrigin: string): void {
    let suppliedOrigin = origin;
    if (!suppliedOrigin && referer) {
        try {
            suppliedOrigin = new URL(referer).origin;
        } catch {
            throw new ForbiddenError('Untrusted request origin');
        }
    }
    const allowedOrigins = [requestOrigin, config.cors.origin].filter((value) => value !== '*');
    if (!suppliedOrigin || !allowedOrigins.includes(suppliedOrigin)) {
        throw new ForbiddenError('Untrusted request origin');
    }
}

export function requiresOriginCheck(method: string, path: string, cookie: string | null | undefined): boolean {
    if (['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) return false;
    let pathEnd = path.length;
    while (pathEnd > 0 && path[pathEnd - 1] === '/') {
        pathEnd -= 1;
    }
    const normalizedPath = path.slice(0, pathEnd).toLowerCase();
    return Boolean(readAuthCookie(cookie)) || [
        '/api/auth/login',
        '/api/auth/register',
        '/api/auth/google',
        '/api/auth/reset-password',
        '/api/auth/logout',
    ].includes(normalizedPath);
}
