import { API_ERROR_CODES, VALIDATION_ERROR_CODES } from '@mineli-ink/shared';

export const openApiSpec = {
    openapi: '3.1.0',
    info: {
        title: 'Mineli Ink API',
        version: '1.0.0',
        description:
            'Backend API for authentication and booking workflows. All payloads are JSON and validated server-side.',
    },
    servers: [{ url: '/', description: 'Current backend base path' }],
    tags: [
        { name: 'Health' },
        { name: 'Auth' },
        { name: 'Booking' },
        { name: 'Flash' },
        { name: 'Admin' },
        { name: 'InstagramGallery' },
        { name: 'GooglePlaceReviews' },
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'Use header Authorization: Bearer <token> on protected endpoints.',
            },
            cookieAuth: {
                type: 'apiKey',
                in: 'cookie',
                name: 'mineli_session',
                description: 'HttpOnly session cookie issued by authentication endpoints.',
            },
        },
        schemas: {
            ValidationError: {
                type: 'object',
                required: ['field', 'code', 'message'],
                properties: {
                    field: { type: 'string', description: 'Dot-separated field path; empty for the root value.' },
                    code: { type: 'string', enum: Object.values(VALIDATION_ERROR_CODES), description: 'Stable validation error code.' },
                    message: { type: 'string', minLength: 1 },
                },
            },
            ErrorResponse: {
                type: 'object',
                required: ['success', 'code', 'message'],
                properties: {
                    success: { type: 'boolean', const: false },
                    code: { type: 'string', enum: Object.values(API_ERROR_CODES), description: 'Stable API error code.' },
                    message: { type: 'string', minLength: 1, description: 'Human-readable diagnostic, not a translation key.' },
                    details: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/ValidationError' },
                    },
                },
            },
            AuthUser: {
                type: 'object',
                required: ['id', 'name', 'email', 'role'],
                properties: {
                    id: { type: 'string', minLength: 1 },
                    name: { type: 'string', minLength: 1 },
                    email: { type: 'string', format: 'email' },
                    role: { type: 'string', enum: ['client', 'admin'] },
                    phoneNumber: {
                        anyOf: [
                            { type: 'string', pattern: '^\\+?[0-9 ()-]{7,20}$' },
                            { type: 'null' },
                        ],
                    },
                },
            },
            AuthPayload: {
                type: 'object',
                required: ['user'],
                properties: {
                    user: { $ref: '#/components/schemas/AuthUser' },
                },
            },
            AuthResponse: {
                type: 'object',
                required: ['success', 'data'],
                properties: {
                    success: { type: 'boolean', const: true },
                    data: { $ref: '#/components/schemas/AuthPayload' },
                },
            },
            RegisterRequest: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                    name: { type: 'string', minLength: 2, maxLength: 100 },
                    email: { type: 'string', format: 'email' },
                    password: {
                        type: 'string',
                        minLength: 12,
                        description: 'At least 12 Unicode code points, including an uppercase letter, a decimal digit, and a punctuation or symbol character.',
                    },
                    phoneNumber: { type: 'string', pattern: '^\\+?[0-9 ()-]{7,20}$' },
                },
            },
            LoginRequest: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                    email: { type: 'string', format: 'email' },
                    password: { type: 'string', minLength: 1 },
                },
            },
            GoogleLoginRequest: {
                type: 'object',
                required: ['idToken'],
                properties: {
                    idToken: { type: 'string', minLength: 1 },
                },
                GoogleAuthConfigResponse: {
                    type: 'object',
                    required: ['success', 'data'],
                    properties: {
                        success: { type: 'boolean', const: true },
                        data: {
                            type: 'object',
                            required: ['clientId'],
                            properties: { clientId: { type: 'string', minLength: 1 } },
                        },
                    },
                },
            },
            ForgotPasswordRequest: {
                type: 'object',
                required: ['email'],
                properties: {
                    email: { type: 'string', format: 'email' },
                },
            },
            ResetPasswordRequest: {
                type: 'object',
                required: ['token', 'password'],
                properties: {
                    token: { type: 'string', minLength: 1 },
                    password: {
                        type: 'string',
                        minLength: 12,
                        description: 'At least 12 Unicode code points, including an uppercase letter, a decimal digit, and a punctuation or symbol character.',
                    },
                },
            },
            ForgotPasswordResponse: {
                type: 'object',
                required: ['success', 'data'],
                properties: {
                    success: { type: 'boolean', const: true },
                    data: {
                        type: 'object',
                        required: ['message'],
                        properties: {
                            message: { type: 'string', minLength: 1 },
                        },
                    },
                },
            },
            UserOrder: {
                type: 'object',
                required: ['id', 'productId', 'productName', 'productStatus', 'intent', 'createdAt', 'updatedAt'],
                properties: {
                    id: { type: 'string', minLength: 1 },
                    productId: { type: 'string', minLength: 1 },
                    productName: { type: 'string', minLength: 1 },
                    productStatus: { type: 'string', enum: ['available', 'reserved', 'sold'] },
                    intent: { type: 'string', enum: ['requested', 'purchased'] },
                    createdAt: { type: 'string', format: 'date-time' },
                    updatedAt: { type: 'string', format: 'date-time' },
                },
            },
            UserOrderListResponse: {
                type: 'object',
                required: ['success', 'data'],
                properties: {
                    success: { type: 'boolean', const: true },
                    data: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/UserOrder' },
                    },
                },
            },
            UpsertOrderRequest: {
                type: 'object',
                required: ['productId'],
                properties: {
                    productId: { type: 'string', minLength: 1 },
                    intent: { type: 'string', enum: ['requested', 'purchased'], default: 'requested' },
                },
            },
            BookingSubmitRequest: {
                type: 'object',
                required: [
                    'name',
                    'email',
                    'placement',
                    'approximateSize',
                    'referenceImages',
                    'availabilityYear',
                    'availabilityMonths',
                    'availabilityWeekdays',
                    'availabilityDayPeriods',
                ],
                properties: {
                    name: { type: 'string', minLength: 3, description: 'Full name of the requester.' },
                    email: { type: 'string', format: 'email' },
                    placement: {
                        type: 'string',
                        minLength: 1,
                        description: 'Body placement, e.g. "Antebraço interno, Coxa frente, Costas".',
                    },
                    approximateSize: {
                        type: 'string',
                        minLength: 1,
                        description:
                            'Free-form value chosen by the user. The backend does not validate against a fixed enum — the set of selectable values and their display labels are owned by the frontend i18n catalogue.',
                    },
                    referenceImages: {
                        type: 'array',
                        items: { type: 'string', format: 'binary' },
                        minItems: 1,
                        maxItems: 5,
                        description:
                            '1-5 reference image files (jpg, png, webp, heic, heif; max 10MB each), sent as multipart/form-data and forwarded as real email attachments.',
                    },
                    likedWorkReason: {
                        type: 'string',
                        default: '',
                        description: 'What the requester liked about the references shared.',
                    },
                    placementPhoto: {
                        type: 'string',
                        format: 'binary',
                        description: 'Optional photo file showing the body area to be tattooed.',
                    },
                    availabilityYear: {
                        type: 'integer',
                        minimum: 2000,
                        maximum: 2100,
                        description: 'Current UTC year. Dates must be from tomorrow onwards.',
                    },
                    availabilityMonths: {
                        type: 'array',
                        items: {
                            type: 'integer',
                            minimum: 1,
                            maximum: 12,
                        },
                        minItems: 1,
                        description: 'Selected months (1-12).',
                    },
                    availabilityWeekdays: {
                        type: 'array',
                        items: {
                            type: 'integer',
                            enum: [2, 3, 5, 6],
                        },
                        availabilityDayPeriods: {
                            type: 'array', minItems: 1, items: { type: 'string', enum: ['morning', 'afternoon'] },
                        },
                        minItems: 1,
                        description:
                            'Selected weekdays as JavaScript day numbers. Allowed values: Tuesday(2), Wednesday(3), Friday(5), Saturday(6).',
                    },
                    createdAt: { type: 'string', format: 'date-time' },
                },
            },
            BookingSubmitResponse: {
                type: 'object',
                required: ['success', 'data'],
                properties: {
                    success: { type: 'boolean', const: true },
                    data: {
                        type: 'object',
                        required: ['delivered'],
                        properties: { delivered: { type: 'boolean', const: true } },
                    },
                },
            },
            HealthResponse: {
                type: 'object',
                required: ['status', 'timestamp'],
                properties: {
                    status: { type: 'string', const: 'ok' },
                    timestamp: { type: 'string', format: 'date-time' },
                },
            },
            FlashStatus: {
                type: 'string',
                enum: ['available', 'reserved', 'sold'],
                description: 'Availability state of a flash design.',
            },
            Flash: {
                type: 'object',
                required: ['id', 'name', 'imageUrls', 'size', 'price', 'status'],
                properties: {
                    id: { type: 'string', minLength: 1 },
                    name: { type: 'string', minLength: 1 },
                    description: { type: 'string', nullable: true, description: 'Optional description provided by the studio.' },
                    imageUrls: { type: 'array', minItems: 1, items: { type: 'string', minLength: 1 }, description: 'Ordered R2 object keys (for example flashes/botanica_1.jpeg).' },
                    size: { type: 'string', minLength: 1, description: 'Human-readable size, e.g. "6cm x 6cm".' },
                    price: { type: 'number', exclusiveMinimum: 0 },
                    status: { $ref: '#/components/schemas/FlashStatus' },
                },
            },
            FlashListResponse: {
                type: 'object',
                required: ['success', 'data'],
                properties: {
                    success: { type: 'boolean', const: true },
                    data: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/Flash' },
                    },
                },
            },
            FlashSubCategoryListResponse: {
                type: 'object',
                required: ['success', 'data'],
                properties: {
                    success: { type: 'boolean', const: true },
                    data: {
                        type: 'array',
                        items: { type: 'string', minLength: 1 },
                    },
                },
            },
            AdminCategory: {
                type: 'object',
                required: ['id', 'name'],
                properties: {
                    id: { type: 'string', minLength: 1 },
                    name: { type: 'string', minLength: 1, maxLength: 120 },
                },
            },
            AdminProduct: {
                type: 'object',
                required: ['id', 'name', 'imageUrls', 'size', 'price', 'status', 'category', 'subCategoryNames', 'createdAt', 'updatedAt'],
                properties: {
                    id: { type: 'string', minLength: 1 },
                    name: { type: 'string', minLength: 1 },
                    description: { type: ['string', 'null'] },
                    imageUrls: { type: 'array', minItems: 1, items: { type: 'string', minLength: 1 } },
                    size: { type: 'string', minLength: 1 },
                    price: { type: 'number', exclusiveMinimum: 0 },
                    status: { $ref: '#/components/schemas/FlashStatus' },
                    category: { $ref: '#/components/schemas/AdminCategory' },
                    subCategoryNames: { type: 'array', items: { type: 'string', minLength: 1 } },
                    createdAt: { type: 'string', format: 'date-time' },
                    updatedAt: { type: 'string', format: 'date-time' },
                },
            },
            UpsertAdminProductRequest: {
                type: 'object',
                additionalProperties: false,
                required: ['name', 'imageUrls', 'size', 'price', 'status', 'categoryId'],
                properties: {
                    name: { type: 'string', minLength: 1, maxLength: 120 },
                    description: { type: ['string', 'null'], maxLength: 1000 },
                    imageUrls: { type: 'array', minItems: 1, items: { type: 'string', minLength: 1 } },
                    size: { type: 'string', minLength: 1, maxLength: 120 },
                    price: { type: 'number', exclusiveMinimum: 0 },
                    status: { $ref: '#/components/schemas/FlashStatus' },
                    categoryId: { type: 'string', minLength: 1 },
                    subCategoryNames: { type: 'array', items: { type: 'string', minLength: 1 }, default: [] },
                },
            },
            FlashRequestPayload: {
                type: 'object',
                required: ['name', 'email', 'phoneNumber', 'availabilityYear', 'availabilityMonths', 'availabilityWeekdays', 'availabilityDayPeriods'],
                properties: {
                    name: { type: 'string', minLength: 2, maxLength: 100, description: 'Full name of the requester.' },
                    email: { type: 'string', format: 'email' },
                    phoneNumber: { type: 'string', pattern: '^\\+?[0-9 ()-]{7,20}$' },
                    availabilityYear: { type: 'integer', description: 'Current UTC year; dates must be from tomorrow onwards.' },
                    availabilityMonths: { type: 'array', minItems: 1, items: { type: 'integer', minimum: 1, maximum: 12 } },
                    availabilityWeekdays: { type: 'array', minItems: 1, items: { type: 'integer', enum: [2, 3, 5, 6] } },
                    availabilityDayPeriods: { type: 'array', minItems: 1, items: { type: 'string', enum: ['morning', 'afternoon'] } },
                    description: {
                        type: 'string',
                        maxLength: 1000,
                        default: '',
                        description: 'Optional extra context provided by the requester.',
                    },
                },
            },
            FlashRequestResponse: {
                type: 'object',
                required: ['success', 'data'],
                properties: {
                    success: { type: 'boolean', const: true },
                    data: {
                        type: 'object',
                        required: ['delivered'],
                        properties: { delivered: { type: 'boolean', const: true } },
                    },
                },
            },
            I18nAutomationTriggerRequest: {
                type: 'object',
                required: ['entityType', 'value'],
                properties: {
                    entityType: { type: 'string', enum: ['sub-category', 'category'] },
                    value: { type: 'string', minLength: 1, maxLength: 120 },
                    key: {
                        type: 'string',
                        maxLength: 120,
                        pattern: '^[a-zA-Z0-9_][a-zA-Z0-9_-]*$',
                        description: 'Optional stable key slug. When omitted, the automation workflow derives one from value.',
                    },
                    sourceLocale: { type: 'string', enum: ['pt-BR', 'en-GB', 'es-MX'], default: 'pt-BR' },
                },
            },
            I18nAutomationTriggerResponse: {
                type: 'object',
                required: ['success', 'data'],
                properties: {
                    success: { type: 'boolean', const: true },
                    data: {
                        type: 'object',
                        required: ['dispatched'],
                        properties: { dispatched: { type: 'boolean', const: true } },
                    },
                },
            },
            InstagramGalleryPost: {
                type: 'object',
                required: ['id', 'permalink', 'imageUrl', 'caption', 'postedAt'],
                properties: {
                    id: { type: 'string', minLength: 1 },
                    permalink: { type: 'string', format: 'uri' },
                    imageUrl: { type: 'string', description: 'Absolute image URL or a relative /api/media/ path.' },
                    caption: { type: ['string', 'null'] },
                    postedAt: { type: ['string', 'null'], format: 'date-time' },
                },
            },
            InstagramGalleryListResponse: {
                type: 'object',
                required: ['success', 'data'],
                properties: {
                    success: { type: 'boolean', const: true },
                    data: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/InstagramGalleryPost' },
                    },
                },
            },
            GooglePlaceReview: {
                type: 'object',
                required: ['authorName', 'rating', 'comment', 'relativeTimeDescription', 'publishedAt', 'commentImageUrl'],
                properties: {
                    authorName: { type: 'string', minLength: 1 },
                    rating: { type: 'number', minimum: 1, maximum: 5 },
                    comment: { type: 'string', minLength: 1 },
                    relativeTimeDescription: { type: 'string', minLength: 1 },
                    publishedAt: { type: ['string', 'null'], format: 'date-time' },
                    commentImageUrl: { type: ['string', 'null'], format: 'uri' },
                },
            },
            GooglePlaceReviewsResponse: {
                type: 'object',
                required: ['success', 'data'],
                properties: {
                    success: { type: 'boolean', const: true },
                    data: {
                        type: 'object',
                        required: ['placeName', 'placeRating', 'totalRatings', 'monthlyUsage', 'reviews'],
                        properties: {
                            placeName: { type: 'string', minLength: 1 },
                            placeRating: { type: ['number', 'null'], minimum: 0, maximum: 5 },
                            totalRatings: { type: ['integer', 'null'], minimum: 0 },
                            monthlyUsage: {
                                type: 'object',
                                required: ['limit', 'used', 'remaining', 'month'],
                                properties: {
                                    limit: { type: 'integer', minimum: 1 },
                                    used: { type: 'integer', minimum: 0 },
                                    remaining: { type: 'integer', minimum: 0 },
                                    month: { type: 'string', pattern: '^\\d{4}-\\d{2}$' },
                                },
                            },
                            reviews: {
                                type: 'array',
                                items: { $ref: '#/components/schemas/GooglePlaceReview' },
                            },
                        },
                    },
                },
            },
        },
    },
    paths: {
        '/health': {
            get: {
                tags: ['Health'],
                summary: 'Health check',
                security: [],
                responses: {
                    '200': {
                        description: 'Service is healthy',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/HealthResponse' },
                                examples: {
                                    ok: {
                                        value: {
                                            status: 'ok',
                                            timestamp: '2026-09-23T10:00:00.000Z',
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/auth/register': {
            post: {
                tags: ['Auth'],
                summary: 'Create account with email/password',
                security: [],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/RegisterRequest' },
                            examples: {
                                basic: {
                                    value: {
                                        name: 'Jane Doe',
                                        email: 'jane@example.com',
                                        password: 'Supersecure123!',
                                        phoneNumber: '+351912345678',
                                    },
                                },
                            },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'User registered and authenticated',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/AuthResponse' },
                            },
                        },
                    },
                    '400': {
                        description: 'Validation failed',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                    '409': {
                        description: 'Email already exists',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/auth/login': {
            post: {
                tags: ['Auth'],
                summary: 'Authenticate with email/password',
                security: [],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/LoginRequest' },
                            examples: {
                                basic: {
                                    value: {
                                        email: 'jane@example.com',
                                        password: 'Supersecure123!',
                                    },
                                },
                            },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Authenticated',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/AuthResponse' },
                            },
                        },
                    },
                    '400': {
                        description: 'Validation failed',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                    '401': {
                        description: 'Invalid credentials',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/auth/google/config': {
            get: {
                tags: ['Auth'],
                summary: 'Get the public Google OAuth client ID',
                security: [],
                responses: {
                    '200': {
                        description: 'Public Google authentication configuration',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/GoogleAuthConfigResponse' },
                            },
                        },
                    },
                    '500': {
                        description: 'Google authentication configuration unavailable',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/auth/google': {
            post: {
                tags: ['Auth'],
                summary: 'Authenticate with Google ID token',
                security: [],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/GoogleLoginRequest' },
                            examples: {
                                basic: {
                                    value: {
                                        idToken: 'eyJhbGciOiJSUzI1NiIsImtpZCI6IjE2In0...',
                                    },
                                },
                            },
                            '/api/auth/forgot-password': {
                                post: {
                                    tags: ['Auth'],
                                    summary: 'Send password reset link',
                                    security: [],
                                    requestBody: {
                                        required: true,
                                        content: {
                                            'application/json': {
                                                schema: { $ref: '#/components/schemas/ForgotPasswordRequest' },
                                            },
                                        },
                                    },
                                    responses: {
                                        '200': {
                                            description: 'Reset request accepted',
                                            content: {
                                                'application/json': {
                                                    schema: { $ref: '#/components/schemas/ForgotPasswordResponse' },
                                                },
                                            },
                                        },
                                        '400': {
                                            description: 'Validation failed',
                                            content: {
                                                'application/json': {
                                                    schema: { $ref: '#/components/schemas/ErrorResponse' },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                            '/api/auth/reset-password': {
                                post: {
                                    tags: ['Auth'],
                                    summary: 'Reset password using reset token',
                                    security: [],
                                    requestBody: {
                                        required: true,
                                        content: {
                                            'application/json': {
                                                schema: { $ref: '#/components/schemas/ResetPasswordRequest' },
                                            },
                                        },
                                    },
                                    responses: {
                                        '200': {
                                            description: 'Password reset and authenticated',
                                            content: {
                                                'application/json': {
                                                    schema: { $ref: '#/components/schemas/AuthResponse' },
                                                },
                                            },
                                        },
                                        '400': {
                                            description: 'Validation failed',
                                            content: {
                                                'application/json': {
                                                    schema: { $ref: '#/components/schemas/ErrorResponse' },
                                                },
                                            },
                                        },
                                        '401': {
                                            description: 'Token invalid or expired',
                                            content: {
                                                'application/json': {
                                                    schema: { $ref: '#/components/schemas/ErrorResponse' },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                            '/api/auth/logout': {
                                post: {
                                    tags: ['Auth'],
                                    summary: 'Clear the session cookie',
                                    description: 'Requires a trusted Origin or Referer.',
                                    security: [],
                                    responses: {
                                        '200': {
                                            description: 'Session cookie cleared',
                                            content: { 'application/json': { schema: {
                                                type: 'object',
                                                required: ['success', 'data'],
                                                properties: {
                                                    success: { type: 'boolean', const: true },
                                                    data: {
                                                        type: 'object',
                                                        required: ['loggedOut'],
                                                        properties: { loggedOut: { type: 'boolean', const: true } },
                                                    },
                                                },
                                            } } },
                                        },
                                        '403': { description: 'Untrusted origin' },
                                    },
                                },
                            },
                            '/api/auth/user': {
                                get: {
                                    tags: ['Auth'],
                                    summary: 'Get current authenticated user',
                                    security: [{ cookieAuth: [] }, { bearerAuth: [] }],
                                    responses: {
                                        '200': {
                                            description: 'Authenticated user profile',
                                            content: {
                                                'application/json': {
                                                    schema: {
                                                        type: 'object',
                                                        required: ['success', 'data'],
                                                        properties: {
                                                            success: { type: 'boolean', const: true },
                                                            data: { $ref: '#/components/schemas/AuthUser' },
                                                        },
                                                    },
                                                },
                                            },
                                        },
                                        '401': {
                                            description: 'Unauthorized',
                                            content: {
                                                'application/json': {
                                                    schema: { $ref: '#/components/schemas/ErrorResponse' },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                            '/api/orders': {
                                get: {
                                    tags: ['Auth'],
                                    summary: 'List current user orders/wishlist intents',
                                    security: [{ cookieAuth: [] }, { bearerAuth: [] }],
                                    responses: {
                                        '200': {
                                            description: 'User orders',
                                            content: {
                                                'application/json': {
                                                    schema: { $ref: '#/components/schemas/UserOrderListResponse' },
                                                },
                                            },
                                        },
                                        '401': {
                                            description: 'Unauthorized',
                                            content: {
                                                'application/json': {
                                                    schema: { $ref: '#/components/schemas/ErrorResponse' },
                                                },
                                            },
                                        },
                                    },
                                },
                                post: {
                                    tags: ['Auth'],
                                    summary: 'Create or update current user product intent',
                                    security: [{ cookieAuth: [] }, { bearerAuth: [] }],
                                    requestBody: {
                                        required: true,
                                        content: {
                                            'application/json': {
                                                schema: { $ref: '#/components/schemas/UpsertOrderRequest' },
                                            },
                                        },
                                    },
                                    responses: {
                                        '200': {
                                            description: 'Saved',
                                            content: {
                                                'application/json': {
                                                    schema: {
                                                        type: 'object',
                                                        required: ['success', 'data'],
                                                        properties: {
                                                            success: { type: 'boolean', const: true },
                                                            data: {
                                                                type: 'object',
                                                                required: ['saved'],
                                                                properties: {
                                                                    saved: { type: 'boolean', const: true },
                                                                },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        },
                                        '400': {
                                            description: 'Validation failed',
                                            content: {
                                                'application/json': {
                                                    schema: { $ref: '#/components/schemas/ErrorResponse' },
                                                },
                                            },
                                        },
                                        '401': {
                                            description: 'Unauthorized',
                                            content: {
                                                'application/json': {
                                                    schema: { $ref: '#/components/schemas/ErrorResponse' },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Authenticated',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/AuthResponse' },
                            },
                        },
                    },
                    '400': {
                        description: 'Validation failed',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                    '401': {
                        description: 'Invalid Google token',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/booking/submit': {
            post: {
                tags: ['Booking'],
                summary: 'Submit booking request form',
                description:
                    'Public endpoint. Behind Nginx with rate limiting configured to 10 requests/second per IP (burst 20). Accepts multipart/form-data so reference images and the placement photo are uploaded and forwarded as real email attachments.',
                security: [],
                requestBody: {
                    required: true,
                    content: {
                        'multipart/form-data': {
                            schema: { $ref: '#/components/schemas/BookingSubmitRequest' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Submission forwarded',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/BookingSubmitResponse' },
                                examples: {
                                    delivered: {
                                        value: {
                                            success: true,
                                            data: { delivered: true },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    '400': {
                        description: 'Validation failed',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                    '429': {
                        description: 'Rate limit exceeded',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                    '500': {
                        description: 'Forwarding failed',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/openapi.json': {
            get: {
                tags: ['Health'],
                summary: 'Get OpenAPI specification',
                security: [],
                responses: {
                    '200': {
                        description: 'OpenAPI document',
                    },
                },
            },
        },
        '/api/admin/board/products': {
            get: {
                tags: ['Admin'],
                summary: 'List products',
                description: 'Requires an authenticated admin.',
                security: [{ cookieAuth: [] }, { bearerAuth: [] }],
                responses: {
                    '200': {
                        description: 'Products fetched',
                        content: { 'application/json': { schema: {
                            type: 'object',
                            required: ['success', 'data'],
                            properties: {
                                success: { type: 'boolean', const: true },
                                data: { type: 'array', items: { $ref: '#/components/schemas/AdminProduct' } },
                            },
                        } } },
                    },
                },
            },
            post: {
                tags: ['Admin'],
                summary: 'Create a product',
                description: 'Requires an authenticated admin.',
                security: [{ cookieAuth: [] }, { bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/UpsertAdminProductRequest' } } },
                },
                responses: {
                    '200': { description: 'Product created (Worker)' },
                    '201': { description: 'Product created (Express)' },
                    '400': { description: 'Invalid product' },
                },
            },
        },
        '/api/admin/board/products/{productId}': {
            parameters: [{ name: 'productId', in: 'path', required: true, schema: { type: 'string' } }],
            patch: {
                tags: ['Admin'],
                summary: 'Update a product',
                description: 'Requires an authenticated admin.',
                security: [{ cookieAuth: [] }, { bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/UpsertAdminProductRequest' } } },
                },
                responses: { '200': { description: 'Product updated' }, '400': { description: 'Invalid product' } },
            },
            delete: {
                tags: ['Admin'],
                summary: 'Delete a product',
                description: 'Requires an authenticated admin.',
                security: [{ cookieAuth: [] }, { bearerAuth: [] }],
                responses: { '200': { description: 'Product deleted' } },
            },
        },
        '/api/admin/board/categories': {
            get: {
                tags: ['Admin'],
                summary: 'List product categories',
                description: 'Requires an authenticated admin.',
                security: [{ cookieAuth: [] }, { bearerAuth: [] }],
                responses: { '200': { description: 'Categories fetched', content: { 'application/json': { schema: {
                    type: 'object',
                    required: ['success', 'data'],
                    properties: {
                        success: { type: 'boolean', const: true },
                        data: { type: 'array', items: { $ref: '#/components/schemas/AdminCategory' } },
                    },
                } } } } },
            },
            post: {
                tags: ['Admin'],
                summary: 'Create a category',
                description: 'Requires an authenticated admin.',
                security: [{ cookieAuth: [] }, { bearerAuth: [] }],
                requestBody: { required: true, content: { 'application/json': { schema: {
                    type: 'object', required: ['name'], properties: { name: { type: 'string', minLength: 1, maxLength: 120 } },
                } } } },
                responses: { '200': { description: 'Category created (Worker)' }, '201': { description: 'Category created (Express)' } },
            },
        },
        '/api/admin/board/sub-categories': {
            get: {
                tags: ['Admin'],
                summary: 'List subcategories',
                description: 'Requires an authenticated admin. Subcategories are shared and may be linked to multiple products.',
                security: [{ cookieAuth: [] }, { bearerAuth: [] }],
                responses: { '200': { description: 'Subcategories fetched', content: { 'application/json': {
                    schema: { $ref: '#/components/schemas/FlashSubCategoryListResponse' },
                } } } },
            },
            post: {
                tags: ['Admin'],
                summary: 'Create or return a subcategory',
                description: 'Requires an authenticated admin.',
                security: [{ cookieAuth: [] }, { bearerAuth: [] }],
                requestBody: { required: true, content: { 'application/json': { schema: {
                    type: 'object', required: ['name'], properties: { name: { type: 'string', minLength: 1, maxLength: 120 } },
                } } } },
                responses: { '200': { description: 'Subcategory saved (Worker)' }, '201': { description: 'Subcategory saved (Express)' } },
            },
        },
        '/api/admin/board/upload-image': {
            post: {
                tags: ['Admin'],
                summary: 'Upload a product image',
                description: 'Requires an authenticated admin.',
                security: [{ cookieAuth: [] }, { bearerAuth: [] }],
                requestBody: { required: true, content: { 'multipart/form-data': { schema: {
                    type: 'object',
                    required: ['category', 'file'],
                    properties: { category: { type: 'string' }, file: { type: 'string', format: 'binary' } },
                } } } },
                responses: { '200': { description: 'Image uploaded (Worker)' }, '201': { description: 'Image uploaded (Express)' } },
            },
        },
        '/api/flashes': {
            get: {
                tags: ['Flash'],
                summary: 'List available flash designs',
                description:
                    'Public endpoint. Behind Nginx with rate limiting configured to 10 requests/second per IP (burst 20).',
                security: [],
                parameters: [
                    {
                        name: 'subCategory',
                        in: 'query',
                        required: false,
                        schema: {
                            type: 'string',
                            minLength: 1,
                        },
                        description:
                            'Optional subcategory name. Returns only FLASH products linked to this subcategory.',
                    },
                ],
                responses: {
                    '200': {
                        description: 'Flash catalog fetched',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/FlashListResponse' },
                                examples: {
                                    flashes: {
                                        value: {
                                            success: true,
                                            data: [
                                                {
                                                    id: 'flash-borboleta-01',
                                                    name: 'Borboleta Minimalista',
                                                    imageUrls: [
                                                        'flashes/flash-borboleta-01.jpg',
                                                        'flashes/flash-borboleta-detail.jpg',
                                                    ],
                                                    size: '6cm x 6cm',
                                                    price: 250,
                                                    status: 'available',
                                                },
                                            ],
                                        },
                                    },
                                },
                            },
                        },
                    },
                    '429': {
                        description: 'Rate limit exceeded',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/flashes/sub-categories': {
            get: {
                tags: ['Flash'],
                summary: 'List available flash subcategories',
                description:
                    'Public endpoint. Returns distinct subcategory names currently linked to FLASH products.',
                security: [],
                responses: {
                    '200': {
                        description: 'Flash subcategories fetched',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/FlashSubCategoryListResponse' },
                                examples: {
                                    subCategories: {
                                        value: {
                                            success: true,
                                            data: ['Botanica', 'Criaturas', 'Oceano'],
                                        },
                                    },
                                },
                            },
                        },
                    },
                    '429': {
                        description: 'Rate limit exceeded',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/flashes/{flashId}/request': {
            post: {
                tags: ['Flash'],
                summary: 'Request a specific flash design',
                description:
                    'Public endpoint. Sends a notification email to the studio via the configured EmailService. Behind Nginx with rate limiting configured to 10 requests/second per IP (burst 20). A lightweight in-memory guard rejects an identical (flashId + email) request repeated within 10 seconds.',
                security: [],
                parameters: [
                    {
                        name: 'flashId',
                        in: 'path',
                        required: true,
                        schema: { type: 'string', minLength: 1 },
                        description: 'Id of the flash design being requested.',
                    },
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/FlashRequestPayload' },
                            examples: {
                                sample: {
                                    value: {
                                        name: 'Jane Doe',
                                        email: 'jane@example.com',
                                        phoneNumber: '+55 11 99999-0000',
                                        description: 'Quero esse na coxa, em preto e cinza.',
                                        availabilityYear: 2026,
                                        availabilityMonths: [12],
                                        availabilityWeekdays: [2, 5],
                                        availabilityDayPeriods: ['morning'],
                                    },
                                },
                            },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Request forwarded to the studio',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/FlashRequestResponse' },
                                examples: {
                                    delivered: {
                                        value: {
                                            success: true,
                                            data: { delivered: true },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    '400': {
                        description: 'Validation failed',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                    '404': {
                        description: 'Flash design not found',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                    '409': {
                        description: 'Flash design is no longer available, or the same request was already submitted moments ago',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                    '429': {
                        description: 'Rate limit exceeded',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                    '500': {
                        description: 'Forwarding failed',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/automation/i18n/entries': {
            post: {
                tags: ['Admin'],
                summary: 'Trigger i18n automation for a new subcategory/category term',
                description:
                    'Protected endpoint (ADMIN_API_TOKEN). Sends a repository_dispatch event to GitHub so CI can generate translations, commit, push, and open PRs.',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/I18nAutomationTriggerRequest' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Dispatch accepted',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/I18nAutomationTriggerResponse' },
                            },
                        },
                    },
                    '401': {
                        description: 'Invalid or missing admin token',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                    '503': {
                        description: 'Dispatch integration unavailable',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/instagram-gallery': {
            get: {
                tags: ['InstagramGallery'],
                summary: 'List instagram gallery posts',
                description:
                    'Public endpoint. Returns image-only Instagram posts fetched through Bright Data and cached by the backend.',
                security: [],
                responses: {
                    '200': {
                        description: 'Gallery fetched',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/InstagramGalleryListResponse' },
                                examples: {
                                    gallery: {
                                        value: {
                                            success: true,
                                            data: [
                                                {
                                                    id: '3502818312323403222',
                                                    permalink: 'https://www.instagram.com/p/DEMO1/',
                                                    imageUrl: 'https://cdn.example.com/demo-image.jpg',
                                                    caption: 'Novo trabalho disponível.',
                                                    postedAt: '2026-11-20T09:20:31.000Z',
                                                },
                                            ],
                                        },
                                    },
                                },
                            },
                        },
                    },
                    '500': {
                        description: 'Unexpected error',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/google-place-reviews': {
            get: {
                tags: ['GooglePlaceReviews'],
                summary: 'List Google Place reviews',
                description:
                    'Public endpoint. Returns review cards data from Google Place Details and enforces a backend monthly request cap.',
                security: [],
                responses: {
                    '200': {
                        description: 'Place reviews fetched',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/GooglePlaceReviewsResponse' },
                                examples: {
                                    reviews: {
                                        value: {
                                            success: true,
                                            data: {
                                                placeName: 'Mineli Silva Tattoo',
                                                placeRating: 4.9,
                                                totalRatings: 112,
                                                monthlyUsage: {
                                                    limit: 900,
                                                    used: 12,
                                                    remaining: 888,
                                                    month: '2026-12',
                                                },
                                                reviews: [
                                                    {
                                                        authorName: 'Ana Costa',
                                                        rating: 5,
                                                        comment: 'Atendimento impecável e traço incrível.',
                                                        relativeTimeDescription: 'há 2 semanas',
                                                        publishedAt: '2026-11-18T14:12:00Z',
                                                        commentImageUrl: null,
                                                    },
                                                ],
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    '429': {
                        description: 'Monthly quota exceeded',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                    '503': {
                        description: 'Google Places unavailable or not configured',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
    },
} as const;
