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
        },
        schemas: {
            ValidationError: {
                type: 'object',
                required: ['field', 'message'],
                properties: {
                    field: { type: 'string', minLength: 1 },
                    message: { type: 'string', minLength: 1 },
                },
            },
            ErrorResponse: {
                type: 'object',
                required: ['success', 'error'],
                properties: {
                    success: { type: 'boolean', const: false },
                    error: { type: 'string', minLength: 1 },
                    errors: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/ValidationError' },
                    },
                },
            },
            AuthUser: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                    name: { type: 'string', minLength: 1 },
                    email: { type: 'string', format: 'email' },
                    password: { type: ['string', 'null'], minLength: 8 },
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
                required: ['token', 'user'],
                properties: {
                    token: { type: 'string', minLength: 1 },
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
                    password: { type: 'string', minLength: 8 },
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
                        description: 'Selected year for booking availability.',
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
            FlashRequestPayload: {
                type: 'object',
                required: ['name', 'email', 'phoneNumber'],
                properties: {
                    name: { type: 'string', minLength: 2, maxLength: 100, description: 'Full name of the requester.' },
                    email: { type: 'string', format: 'email' },
                    phoneNumber: { type: 'string', pattern: '^\\+?[0-9 ()-]{7,20}$' },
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
                                        password: 'supersecure123',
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
                                        password: 'supersecure123',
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
        '/api/flashes': {
            get: {
                tags: ['Flash'],
                summary: 'List available flash designs',
                description:
                    'Public endpoint. Behind Nginx with rate limiting configured to 10 requests/second per IP (burst 20).',
                security: [],
                parameters: [
                    {
                        name: 'theme',
                        in: 'query',
                        required: false,
                        schema: {
                            type: 'string',
                            enum: ['Botanica', 'Criaturas', 'borboletas', 'Oceano'],
                        },
                        description:
                            'Optional flash theme flag. When provided, returns only products from category FLASH that belong to this theme.',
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
