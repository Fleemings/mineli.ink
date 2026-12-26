import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { VALIDATION_ERROR_CODES } from '@mineli-ink/shared';
import { z } from 'zod';
import {
    apiSuccessResponseSchema,
    BOOKING_ACCEPTED_IMAGE_MIME_TYPES,
    BOOKING_MAX_FILE_SIZE_BYTES,
    BOOKING_MAX_REFERENCE_IMAGES,
    BOOKING_MIN_REFERENCE_IMAGES,
    bookingSubmitSchema,
    HTTP_STATUS,
    ValidationFailedError,
    type ValidationError,
} from '../contracts';
import { validate } from '../middleware';
import { BookingService } from '../services/booking/booking.service';

const router = Router();
const bookingService = new BookingService();

type BookingUploadFields = {
    referenceImages?: Express.Multer.File[];
    placementPhoto?: Express.Multer.File[];
};

const uploadBookingFiles = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: BOOKING_MAX_FILE_SIZE_BYTES },
    fileFilter: (_req, file, callback) => {
        if (!BOOKING_ACCEPTED_IMAGE_MIME_TYPES.has(file.mimetype)) {
            callback(new ValidationFailedError([{
                field: 'files', code: VALIDATION_ERROR_CODES.FILE_TYPE_INVALID, message: 'File type is not supported.',
            }]));
            return;
        }
        callback(null, true);
    },
}).fields([
    { name: 'referenceImages', maxCount: BOOKING_MAX_REFERENCE_IMAGES },
    { name: 'placementPhoto', maxCount: 1 },
]);

/**
 * Wraps multer so its errors (invalid file, size limit, etc.) surface as a standard
 * `ValidationFailedError` (400) through the shared error middleware, instead of the
 * raw `MulterError` falling through to a generic 500.
 */
function handleBookingUpload(req: Request, res: Response, next: NextFunction): void {
    uploadBookingFiles(req, res, (err: unknown) => {
        if (err) {
            if (err instanceof ValidationFailedError) {
                next(err);
                return;
            }
            if (!(err instanceof multer.MulterError)) {
                next(err);
                return;
            }
            let code: ValidationError['code'] = VALIDATION_ERROR_CODES.FILE_UPLOAD_INVALID;
            if (err.code === 'LIMIT_FILE_SIZE') {
                code = VALIDATION_ERROR_CODES.FILE_TOO_LARGE;
            } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
                code = VALIDATION_ERROR_CODES.FILE_COUNT_INVALID;
            }
            next(new ValidationFailedError([{
                field: err.code === 'LIMIT_UNEXPECTED_FILE'
                    ? (err.field ?? 'files')
                    : 'files',
                code,
                message: err.message,
            }]));
            return;
        }
        next();
    });
}

function requireReferenceImages(req: Request, _res: Response, next: NextFunction): void {
    const files = req.files as BookingUploadFields | undefined;
    const referenceImages = files?.referenceImages ?? [];

    if (
        referenceImages.length < BOOKING_MIN_REFERENCE_IMAGES ||
        referenceImages.length > BOOKING_MAX_REFERENCE_IMAGES
    ) {
        next(
            new ValidationFailedError([
                {
                    field: 'referenceImages',
                    code: VALIDATION_ERROR_CODES.FILE_COUNT_INVALID,
                    message: `Must upload between ${BOOKING_MIN_REFERENCE_IMAGES} and ${BOOKING_MAX_REFERENCE_IMAGES} reference images.`,
                },
            ]),
        );
        return;
    }

    next();
}

router.post(
    '/submit',
    handleBookingUpload,
    requireReferenceImages,
    validate(bookingSubmitSchema),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const files = req.files as BookingUploadFields;
            await bookingService.forwardSubmission(req.body, {
                referenceImages: files.referenceImages ?? [],
                placementPhoto: files.placementPhoto?.[0],
            });
            const response = apiSuccessResponseSchema(z.object({ delivered: z.literal(true) })).parse({
                success: true,
                data: { delivered: true },
            });
            res.status(HTTP_STATUS.OK).json(response);
        } catch (err) {
            next(err);
        }
    },
);

export default router;
