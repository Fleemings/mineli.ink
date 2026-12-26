import { hasValidAvailability } from '@mineli-ink/shared';
import { z } from 'zod';

const weekday = z.union([z.literal(2), z.literal(3), z.literal(5), z.literal(6)]);
const dayPeriod = z.enum(['morning', 'afternoon']);

const fields = {
    availabilityYear: z.number().int(),
    availabilityMonths: z.array(z.number().int().min(1).max(12)).min(1),
    availabilityWeekdays: z.array(weekday).min(1),
    availabilityDayPeriods: z.array(dayPeriod).min(1),
};

function multipartArray(value: unknown): unknown {
    return typeof value === 'string' ? [value] : value;
}

function multipartNumber(value: unknown): unknown {
    return typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
}

export const jsonAvailabilityFields = fields;
export const multipartAvailabilityFields = {
    availabilityYear: z.preprocess(multipartNumber, fields.availabilityYear),
    availabilityMonths: z.preprocess(
        (value) => {
            const array = multipartArray(value);
            return Array.isArray(array) ? array.map(multipartNumber) : array;
        },
        fields.availabilityMonths,
    ),
    availabilityWeekdays: z.preprocess(
        (value) => {
            const array = multipartArray(value);
            return Array.isArray(array) ? array.map(multipartNumber) : array;
        },
        fields.availabilityWeekdays,
    ),
    availabilityDayPeriods: z.preprocess(multipartArray, fields.availabilityDayPeriods),
};

export type Availability = {
    availabilityYear: number;
    availabilityMonths: number[];
    availabilityWeekdays: (2 | 3 | 5 | 6)[];
    availabilityDayPeriods: ('morning' | 'afternoon')[];
};

export function validateAvailability(value: Availability, ctx: z.RefinementCtx): void {
    if (!hasValidAvailability(value.availabilityYear, value.availabilityMonths, value.availabilityWeekdays, new Date())) {
        ctx.addIssue({
            code: 'custom',
            path: ['availabilityWeekdays'],
            message: 'Every selected month and weekday must have a future date in the current UTC year.',
        });
    }
}
