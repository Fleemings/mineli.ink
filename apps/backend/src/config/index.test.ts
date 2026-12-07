import { config, setRuntimeEnv } from './index';

describe('config', () => {
    const originalEnv = process.env;

    beforeEach(() => {
        process.env = { ...originalEnv };
        setRuntimeEnv(null);
    });

    afterAll(() => {
        process.env = originalEnv;
        setRuntimeEnv(null);
    });

    it('uses defaults for optional values', () => {
        expect(config.port).toBe(3000);
        expect(config.cors.origin).toBe('*');
        expect(config.photoGallery.datasetId).toBe('gd_lk5ns7kz21pck8jpis');
        expect(config.photoGallery.instagramUrl).toBe('https://www.instagram.com/mineli.ink');
        expect(config.photoGallery.cacheFilePath).toBe('.cache/instagram-gallery-cache.json');
        expect(config.googlePlaces.textQuery).toBe('Mineli Silva Tattoo');
        expect(config.googlePlaces.monthlyLimit).toBe(900);
        expect(config.googlePlaces.usageFilePath).toBe('.cache/google-places-usage.json');
    });

    it('uses runtime env with trimming and slash normalization', () => {
        setRuntimeEnv({
            PORT: ' 4200 ',
            R2_BASE_URL: 'https://cdn.example.com/mineli///',
            CORS_ORIGIN: ' https://mineli.dev ',
            GOOGLE_PLACES_TEXT_QUERY: '  Mineli Silva Tattoo Lisboa  ',
        });

        expect(config.port).toBe(4200);
        expect(config.r2.r2BaseUrl).toBe('https://cdn.example.com/mineli');
        expect(config.cors.origin).toBe('https://mineli.dev');
        expect(config.googlePlaces.textQuery).toBe('Mineli Silva Tattoo Lisboa');
    });

    it('supports Google Places legacy env aliases', () => {
        setRuntimeEnv({
            GOOGLE_API_KEY: ' legacy-key ',
            GOOGLE_PLACE_ID: ' legacy-place-id ',
        });

        expect(config.googlePlaces.apiKey).toBe('legacy-key');
        expect(config.googlePlaces.placeId).toBe('legacy-place-id');
    });

    it('falls back to integer default for invalid numeric values', () => {
        setRuntimeEnv({
            PORT: 'abc',
            BCRYPT_ROUNDS: 'xyz',
        });

        expect(config.port).toBe(3000);
        expect(config.bcrypt.rounds).toBe(10);
    });

    it('throws for required missing env vars', () => {
        setRuntimeEnv({
            JWT_SECRET: '',
            JWT_EXPIRATION: '',
            GOOGLE_CLIENT_ID: '',
        });

        expect(() => config.jwt.secret).toThrow('Missing environment variable: JWT_SECRET');
        expect(() => config.jwt.expiresIn).toThrow('Missing environment variable: JWT_EXPIRATION');
        expect(() => config.google.clientId).toThrow('Missing environment variable: GOOGLE_CLIENT_ID');
    });
});
