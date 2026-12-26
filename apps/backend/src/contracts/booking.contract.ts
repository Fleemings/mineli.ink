import { z } from 'zod';
import { multipartAvailabilityFields, validateAvailability } from './availability.contract';

// File upload constraints for `POST /booking/submit` (multipart/form-data). Mirrors
// the frontend's own limits (see file-upload.model.ts) so both sides agree without
// either one being the other's source of truth over the network.
export const BOOKING_MIN_REFERENCE_IMAGES = 1;
export const BOOKING_MAX_REFERENCE_IMAGES = 5;
export const BOOKING_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const BOOKING_ACCEPTED_IMAGE_MIME_TYPES: ReadonlySet<string> = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
]);

// `approximateSize` is a free-form string on the backend: the set of selectable values
// and their display labels are owned entirely by the frontend's i18n catalogue, so the
// backend never needs to validate against — or expose — a fixed enum/options list.
export const bookingSubmitSchema = z.object({
    name: z.string().trim().min(3),
    email: z.email().trim().toLowerCase(),
    placement: z.string().trim().min(1),
    approximateSize: z.string().trim().min(1),
    likedWorkReason: z.string().trim().optional().default(''),
    ...multipartAvailabilityFields,
    createdAt: z.string().trim().optional().default(() => new Date().toISOString()),
}).superRefine(validateAvailability);

export type BookingSubmitRequest = z.infer<typeof bookingSubmitSchema>;
