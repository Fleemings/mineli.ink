export function extractBearerToken(authorization: string | null | undefined): string | null {
    if (!authorization) {
        return null;
    }

    const header = authorization.trim();
    if (!header.startsWith('Bearer ')) {
        return null;
    }

    const token = header.slice(7).trim();
    return token || null;
}
