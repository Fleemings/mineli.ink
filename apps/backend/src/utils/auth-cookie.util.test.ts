import { requiresOriginCheck } from './auth-cookie.util';

describe('requiresOriginCheck', () => {
    it('recognizes session endpoints regardless of casing and trailing slashes', () => {
        expect(requiresOriginCheck('POST', '/api/auth/LOGIN', null)).toBe(true);
        expect(requiresOriginCheck('POST', `/api/auth/login${'/'.repeat(10000)}`, null)).toBe(true);
        expect(requiresOriginCheck('POST', '/api/auth/login/other/', null)).toBe(false);
    });

    it('still checks cookie-authenticated writes but not safe methods', () => {
        expect(requiresOriginCheck('POST', '/api/orders/', 'mineli_session=abc')).toBe(true);
        expect(requiresOriginCheck('GET', '/api/auth/login/', 'mineli_session=abc')).toBe(false);
        expect(requiresOriginCheck('POST', '////', null)).toBe(false);
    });
});
