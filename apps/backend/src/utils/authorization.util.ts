import { API_ERROR_CODES } from '@mineli-ink/shared';
import { ERROR_MESSAGES, ForbiddenError, UnauthorizedError, type JwtClaims } from '../contracts';
import { getPrismaClient } from '../database/prisma';

export async function assertUserRole(userId: string, allowedRoles: readonly JwtClaims['role'][]): Promise<void> {
    const user = await getPrismaClient().user.findUnique({
        where: { id: userId },
        select: { role: true },
    });
    if (!user) {
        throw new UnauthorizedError(ERROR_MESSAGES.TOKEN_INVALID_OR_EXPIRED, API_ERROR_CODES.TOKEN_INVALID_OR_EXPIRED);
    }
    if (!allowedRoles.includes(user.role)) {
        throw new ForbiddenError(ERROR_MESSAGES.FORBIDDEN);
    }
}
