import { validate } from './error.middleware';
import { registerSchema } from '../contracts';
import { ValidationFailedError } from '../contracts/error.contract';

describe('validate middleware', () => {
    it('passes parsed body to next for valid payload', () => {
        const middleware = validate(registerSchema);
        const req = {
            body: {
                name: 'Jane',
                email: 'JANE@EXAMPLE.COM',
                password: 'Password123!',
            },
        } as any;
        const next = jest.fn();

        middleware(req, {} as any, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(req.body.email).toBe('jane@example.com');
    });

    it('throws ValidationFailedError for invalid payload', () => {
        const middleware = validate(registerSchema);
        const req = { body: { name: '', email: 'invalid', password: '1' } } as any;

        expect(() => middleware(req, {} as any, jest.fn())).toThrow(ValidationFailedError);
    });
});
