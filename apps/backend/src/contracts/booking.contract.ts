import { z } from 'zod';

export const AVAILABLE_BOOKING_WEEKDAYS: ReadonlySet<number> = new Set([2, 3, 5, 6]);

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

const bookingWeekdaySchema = z.union([
    z.literal(2),
    z.literal(3),
    z.literal(5),
    z.literal(6),
]);

function numberArrayFromMultipart(fieldName: string) {
    return z.preprocess((value) => {
        if (Array.isArray(value)) {
            return value.map((item) => Number.parseInt(String(item), 10));
        }

        if (typeof value === 'string') {
            if (value.trim().length === 0) {
                return [];
            }
            return [Number.parseInt(value, 10)];
        }

        return value;
    }, z.array(z.number().int({ message: `${fieldName} must be integers` })));
}

function hasAtLeastOneFutureDate(
    availabilityYear: number,
    availabilityMonths: readonly number[],
    availabilityWeekdays: readonly number[],
): boolean {
    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    for (const month of availabilityMonths) {
        const daysInMonth = new Date(availabilityYear, month, 0).getDate();
        for (let day = 1; day <= daysInMonth; day++) {
            const candidate = new Date(availabilityYear, month - 1, day);
            if (
                candidate.getMonth() + 1 === month &&
                availabilityWeekdays.includes(candidate.getDay()) &&
                candidate.getTime() >= startOfToday.getTime()
            ) {
                return true;
            }
        }
    }

    return false;
}

// `approximateSize` is a free-form string on the backend: the set of selectable values
// and their display labels are owned entirely by the frontend's i18n catalogue, so the
// backend never needs to validate against — or expose — a fixed enum/options list.
export const bookingSubmitSchema = z.object({
    name: z.string().trim().min(3),
    email: z.email().trim().toLowerCase(),
    placement: z.string().trim().min(1),
    approximateSize: z.string().trim().min(1),
    likedWorkReason: z.string().trim().optional().default(''),
    availabilityYear: z.coerce.number().int().min(2000).max(2100),
    availabilityMonths: numberArrayFromMultipart('availabilityMonths')
        .refine((months) => months.length > 0, {
            message: 'Availability months are required.',
        })
        .refine((months) => months.every((month) => month >= 1 && month <= 12), {
            message: 'Availability months must be between 1 and 12.',
        }),
    availabilityWeekdays: numberArrayFromMultipart('availabilityWeekdays')
        .refine((weekdays) => weekdays.length > 0, {
            message: 'Availability weekdays are required.',
        })
        .pipe(z.array(bookingWeekdaySchema)),
    createdAt: z.string().trim().optional().default(() => new Date().toISOString()),
}).refine(
    (payload) =>
        hasAtLeastOneFutureDate(
            payload.availabilityYear,
            payload.availabilityMonths,
            payload.availabilityWeekdays,
        ),
    {
        message: 'No valid future date remains for the selected availability.',
        path: ['availabilityWeekdays'],
    },
);

export type BookingSubmitRequest = z.infer<typeof bookingSubmitSchema>;
