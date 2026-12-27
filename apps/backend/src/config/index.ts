export type AppRuntimeEnv = Partial<{
    PORT: string;
    DATABASE_URL: string;
    JWT_SECRET: string;
    JWT_EXPIRATION: string;
    GOOGLE_CLIENT_ID: string;
    FRONTEND_BASE_URL: string;
    PASSWORD_RESET_PATH: string;
    PASSWORD_RESET_TOKEN_TTL_MINUTES: string;
    ADMIN_API_TOKEN: string;
    CORS_ORIGIN: string;
    BCRYPT_ROUNDS: string;
    RESEND_API_KEY: string;
    RESEND_FROM_EMAIL: string;
    BOOKING_RECIPIENT_EMAIL: string;
    R2_BASE_URL: string;
    R2_ORIGIN_URL: string;
    PHOTO_GALLERY_API_KEY: string;
    PHOTO_GALLERY_DATASET_ID: string;
    PHOTO_GALLERY_DATASET_ID_SECRET: string;
    PHOTO_GALLERY_INSTAGRAM_URL: string;
    GOOGLE_PLACES_API_KEY: string;
    GOOGLE_API_KEY: string;
    GOOGLE_PLACES_PLACE_ID: string;
    GOOGLE_PLACES_PLACE_ID_SECRET: string;
    GOOGLE_PLACE_ID: string;
    GOOGLE_PLACES_TEXT_QUERY: string;
    GOOGLE_PLACES_MONTHLY_LIMIT: string;
    GOOGLE_PLACES_FETCH_ENABLED: string;
    GITHUB_DISPATCH_TOKEN: string;
    GITHUB_DISPATCH_EVENT_TYPE: string;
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

function parseBooleanEnv(name: keyof AppRuntimeEnv, fallback: boolean): boolean {
    const value = readEnv(name);
    if (!value) {
        return fallback;
    }

    return value.toLowerCase() === 'true';
}

function trimTrailingSlashes(value: string): string {
    let result = value;
    while (result.endsWith('/')) {
        result = result.slice(0, -1);
    }
    return result;
}

const DEFAULT_GOOGLE_PLACES_TEXT_QUERY = 'Mineli Silva Tattoo';
const DEFAULT_GOOGLE_PLACES_MONTHLY_LIMIT = 900;
const DEFAULT_GITHUB_REPOSITORY = 'Fleemings/mineli.ink';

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
    frontend: {
        get baseUrl() {
            return readEnv('FRONTEND_BASE_URL');
        },
        get passwordResetPath() {
            return readEnv('PASSWORD_RESET_PATH') ?? '/reset-password';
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
    auth: {
        get passwordResetTokenTtlMinutes() {
            return parseIntegerEnv('PASSWORD_RESET_TOKEN_TTL_MINUTES', 60);
        },
    },
    resend: {
        get apiKey() {
            return readEnv('RESEND_API_KEY');
        },
        get fromEmail() {
            return readEnv('RESEND_FROM_EMAIL');
        },
    },
    booking: {
        get recipientEmail() {
            return readEnv('BOOKING_RECIPIENT_EMAIL');
        },
    },
    r2: {
        get r2BaseUrl() {
            const value = readEnv('R2_BASE_URL');
            return value ? trimTrailingSlashes(value) : undefined;
        },
        get r2OriginUrl() {
            const value = readEnv('R2_ORIGIN_URL');
            return value ? trimTrailingSlashes(value) : undefined;
        },
    },
    photoGallery: {
        get apiKey() {
            return readEnv('PHOTO_GALLERY_API_KEY');
        },
        get datasetId() {
            return readEnv('PHOTO_GALLERY_DATASET_ID_SECRET') ?? readEnv('PHOTO_GALLERY_DATASET_ID');
        },
        get instagramUrl() {
            return readEnv('PHOTO_GALLERY_INSTAGRAM_URL');
        },
    },
    googlePlaces: {
        get apiKey() {
            return readEnv('GOOGLE_PLACES_API_KEY') ?? readEnv('GOOGLE_API_KEY');
        },
        get placeId() {
            return readEnv('GOOGLE_PLACES_PLACE_ID_SECRET') ?? readEnv('GOOGLE_PLACES_PLACE_ID') ?? readEnv('GOOGLE_PLACE_ID');
        },
        get textQuery() {
            return readEnv('GOOGLE_PLACES_TEXT_QUERY') ?? DEFAULT_GOOGLE_PLACES_TEXT_QUERY;
        },
        get monthlyLimit() {
            return parseIntegerEnv('GOOGLE_PLACES_MONTHLY_LIMIT', DEFAULT_GOOGLE_PLACES_MONTHLY_LIMIT);
        },
        get fetchEnabled() {
            return parseBooleanEnv('GOOGLE_PLACES_FETCH_ENABLED', true);
        },
    },
    github: {
        get repository() {
            return DEFAULT_GITHUB_REPOSITORY;
        },
        get dispatchToken() {
            return readEnv('GITHUB_DISPATCH_TOKEN');
        },
        get dispatchEventType() {
            return readEnv('GITHUB_DISPATCH_EVENT_TYPE') ?? 'i18n_term_created';
        },
    },
} as const;