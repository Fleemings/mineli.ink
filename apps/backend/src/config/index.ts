export type AppRuntimeEnv = Partial<{
    PORT: string;
    DATABASE_URL: string;
    JWT_SECRET: string;
    JWT_EXPIRATION: string;
    GOOGLE_CLIENT_ID: string;
    ADMIN_API_TOKEN: string;
    CORS_ORIGIN: string;
    BCRYPT_ROUNDS: string;
    RESEND_API_KEY: string;
    RESEND_FROM_EMAIL: string;
    R2_BASE_URL: string;
    PHOTO_GALLERY_API_KEY: string;
    PHOTO_GALLERY_DATASET_ID: string;
    PHOTO_GALLERY_INSTAGRAM_URL: string;
    PHOTO_GALLERY_CACHE_FILE_PATH: string;
    GOOGLE_PLACES_API_KEY: string;
    GOOGLE_API_KEY: string;
    GOOGLE_PLACES_PLACE_ID: string;
    GOOGLE_PLACE_ID: string;
    GOOGLE_PLACES_TEXT_QUERY: string;
    GOOGLE_PLACES_MONTHLY_LIMIT: string;
    GOOGLE_PLACES_USAGE_FILE_PATH: string;
}>;

let runtimeEnv: AppRuntimeEnv | null = null;

export function setRuntimeEnv(env: AppRuntimeEnv | null): void {
    runtimeEnv = env;
}

function readEnv(name: keyof AppRuntimeEnv): string | undefined {
    const value = runtimeEnv?.[name] ?? process.env[name];
    return value?.trim() || undefined;
}

function getEnv(name: keyof AppRuntimeEnv): string {
    const value = readEnv(name);

    if (!value) {
        throw new Error(`Missing environment variable: ${name}`);
    }

    return value;
}

function parseIntegerEnv(name: keyof AppRuntimeEnv, fallback: number): number {
    const value = readEnv(name);
    if (!value) {
        return fallback;
    }

    const parsed = Number.parseInt(value, 10);
    return Number.isNaN(parsed) ? fallback : parsed;
}

const DEFAULT_INSTAGRAM_DATASET_ID = 'gd_lk5ns7kz21pck8jpis';
const DEFAULT_INSTAGRAM_URL = 'https://www.instagram.com/mineli.ink';
const DEFAULT_CACHE_FILE_PATH = '.cache/instagram-gallery-cache.json';
const DEFAULT_GOOGLE_PLACES_TEXT_QUERY = 'Mineli Silva Tattoo';
const DEFAULT_GOOGLE_PLACES_MONTHLY_LIMIT = 900;
const DEFAULT_GOOGLE_PLACES_USAGE_FILE_PATH = '.cache/google-places-usage.json';

export const config = {
    get port() {
        return parseIntegerEnv('PORT', 3000);
    },
    get databaseUrl() {
        return readEnv('DATABASE_URL');
    },
    jwt: {
        get secret() {
            return getEnv('JWT_SECRET');
        },
        get expiresIn() {
            return getEnv('JWT_EXPIRATION');
        },
    },
    google: {
        get clientId() {
            return getEnv('GOOGLE_CLIENT_ID');
        },
    },
    admin: {
        get apiToken() {
            return readEnv('ADMIN_API_TOKEN');
        },
    },
    cors: {
        get origin() {
            return readEnv('CORS_ORIGIN') ?? '*';
        },
    },
    bcrypt: {
        get rounds() {
            return parseIntegerEnv('BCRYPT_ROUNDS', 10);
        },
    },
    resend: {
        get apiKey() {
            return readEnv('RESEND_API_KEY');
        },
        get fromEmail() {
            return readEnv('RESEND_FROM_EMAIL') ?? 'onboarding@resend.dev';
        },
    },
    r2: {
        get r2BaseUrl() {
            return readEnv('R2_BASE_URL')?.replace(/\/+$/, '');
        },
    },
    photoGallery: {
        get apiKey() {
            return readEnv('PHOTO_GALLERY_API_KEY');
        },
        get datasetId() {
            return readEnv('PHOTO_GALLERY_DATASET_ID') ?? DEFAULT_INSTAGRAM_DATASET_ID;
        },
        get instagramUrl() {
            return readEnv('PHOTO_GALLERY_INSTAGRAM_URL') ?? DEFAULT_INSTAGRAM_URL;
        },
        get cacheFilePath() {
            return readEnv('PHOTO_GALLERY_CACHE_FILE_PATH') ?? DEFAULT_CACHE_FILE_PATH;
        },
    },
    googlePlaces: {
        get apiKey() {
            return readEnv('GOOGLE_PLACES_API_KEY') ?? readEnv('GOOGLE_API_KEY');
        },
        get placeId() {
            return readEnv('GOOGLE_PLACES_PLACE_ID') ?? readEnv('GOOGLE_PLACE_ID');
        },
        get textQuery() {
            return readEnv('GOOGLE_PLACES_TEXT_QUERY') ?? DEFAULT_GOOGLE_PLACES_TEXT_QUERY;
        },
        get monthlyLimit() {
            return parseIntegerEnv('GOOGLE_PLACES_MONTHLY_LIMIT', DEFAULT_GOOGLE_PLACES_MONTHLY_LIMIT);
        },
        get usageFilePath() {
            return readEnv('GOOGLE_PLACES_USAGE_FILE_PATH') ?? DEFAULT_GOOGLE_PLACES_USAGE_FILE_PATH;
        },
    },
} as const;