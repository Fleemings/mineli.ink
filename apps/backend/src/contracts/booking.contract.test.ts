import { bookingSubmitSchema } from './booking.contract';

const FUTURE_YEAR = new Date().getFullYear() + 1;

describe('booking.contract', () => {
    it('applies defaults and validates submit payload', () => {
        const parsed = bookingSubmitSchema.parse({
            name: 'Jane Doe',
            email: 'JANE@EXAMPLE.COM',
            placement: 'Forearm',
            approximateSize: '7-10',
            availabilityYear: FUTURE_YEAR,
            availabilityMonths: [1],
            availabilityWeekdays: [2, 5],
        });

        expect(parsed.email).toBe('jane@example.com');
        expect(parsed.likedWorkReason).toBe('');
    });

    it('accepts any non-empty approximateSize value (no backend enum)', () => {
        const parsed = bookingSubmitSchema.parse({
            name: 'Jane Doe',
            email: 'jane@example.com',
            placement: 'Forearm',
            approximateSize: 'not-sure-yet',
            availabilityYear: FUTURE_YEAR,
            availabilityMonths: [1],
            availabilityWeekdays: [2, 5],
        });

        expect(parsed.approximateSize).toBe('not-sure-yet');
    });

    it('rejects an empty approximateSize value', () => {
        expect(() =>
            bookingSubmitSchema.parse({
                name: 'Jane Doe',
                email: 'jane@example.com',
                placement: 'Forearm',
                approximateSize: '',
                availabilityYear: FUTURE_YEAR,
                availabilityMonths: [1],
                availabilityWeekdays: [2, 5],
            }),
        ).toThrow();
    });

    it('rejects forbidden weekdays', () => {
        expect(() =>
            bookingSubmitSchema.parse({
                name: 'Jane Doe',
                email: 'jane@example.com',
                placement: 'Forearm',
                approximateSize: '7-10',
                availabilityYear: FUTURE_YEAR,
                availabilityMonths: [1],
                availabilityWeekdays: [4],
            }),
        ).toThrow();
    });

    it('accepts valid structured availability fields', () => {
        const parsed = bookingSubmitSchema.parse({
            name: 'Jane Doe',
            email: 'jane@example.com',
            placement: 'Forearm',
            approximateSize: '7-10',
            availabilityYear: FUTURE_YEAR,
            availabilityMonths: [1, 2],
            availabilityWeekdays: [3, 6],
        });

        expect(parsed.availabilityYear).toBe(FUTURE_YEAR);
        expect(parsed.availabilityMonths).toEqual([1, 2]);
        expect(parsed.availabilityWeekdays).toEqual([3, 6]);
    });
});
