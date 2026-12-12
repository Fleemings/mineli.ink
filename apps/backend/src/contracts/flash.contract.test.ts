import { flashListQuerySchema, flashListSchema, flashRequestSchema, flashSchema } from './flash.contract';

describe('flash.contract', () => {
    it('validates the full static flash catalog', () => {
        const apiShape = [
            {
                id: 'flash-1',
                name: 'Borboleta',
                description: 'Descrição',
                imageUrls: ['flashes/flash-1.jpg', 'flashes/flash-1-detail.jpg'],
                size: '6cm',
                price: 250,
                status: 'available',
            },
        ];
        expect(() => flashListSchema.parse(apiShape)).not.toThrow();
    });

    it('rejects a flash with an invalid status', () => {
        expect(() =>
            flashSchema.parse({
                id: 'flash-1',
                name: 'Borboleta',
                imageUrls: ['/img.jpg'],
                size: '6cm',
                price: 100,
                status: 'pending',
            }),
        ).toThrow();
    });

    it('rejects a flash with a non-positive price', () => {
        expect(() =>
            flashSchema.parse({
                id: 'flash-1',
                name: 'Borboleta',
                imageUrls: ['/img.jpg'],
                size: '6cm',
                price: 0,
                status: 'available',
            }),
        ).toThrow();
    });

    it('accepts a valid flash request payload and defaults description to an empty string', () => {
        const parsed = flashRequestSchema.parse({
            name: 'Jane Doe',
            email: 'JANE@EXAMPLE.COM',
            phoneNumber: '+55 11 99999-0000',
        });

        expect(parsed.email).toBe('jane@example.com');
        expect(parsed.description).toBe('');
    });

    it.each([[], [''], '/image.jpg'].map((imageUrls) => ({ imageUrls })))('rejects invalid image arrays: $imageUrls', ({ imageUrls }) => {
        expect(flashSchema.safeParse({
            id: 'flash-1', name: 'Flash', imageUrls,
            size: '6cm', price: 100, status: 'available',
        }).success).toBe(false);
    });

    it('rejects a flash request with an invalid phone number', () => {
        expect(() =>
            flashRequestSchema.parse({
                name: 'Jane Doe',
                email: 'jane@example.com',
                phoneNumber: 'abc',
            }),
        ).toThrow();
    });

    it('rejects a flash request missing required fields', () => {
        expect(() =>
            flashRequestSchema.parse({
                email: 'jane@example.com',
                phoneNumber: '+5511999990000',
            }),
        ).toThrow();
    });

    it('accepts a known theme query value', () => {
        expect(flashListQuerySchema.parse({ theme: 'Botanica' })).toEqual({ theme: 'Botanica' });
    });

    it('rejects unknown theme query values', () => {
        expect(() => flashListQuerySchema.parse({ theme: 'UnknownTheme' })).toThrow();
    });
});
