import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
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
        callback(null, BOOKING_ACCEPTED_IMAGE_MIME_TYPES.has(file.mimetype));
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
            const message = err instanceof Error ? err.message : 'File upload failed.';
            next(new ValidationFailedError([{ field: 'files', message }]));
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
