export function hasFutureAvailabilityDate(
    year: number,
    month: number,
    weekday: number,
    now: Date,
): boolean {
    if (year !== now.getUTCFullYear() || month < 1 || month > 12) return false;
    const tomorrow = Date.UTC(year, now.getUTCMonth(), now.getUTCDate() + 1);
    const end = Date.UTC(year, month, 1);
    for (let time = Math.max(Date.UTC(year, month - 1, 1), tomorrow); time < end; time += 86_400_000) {
        if (new Date(time).getUTCDay() === weekday) return true;
    }
    return false;
}

export function hasValidAvailability(
    year: number,
    months: readonly number[],
    weekdays: readonly number[],
    now: Date,
): boolean {
    return months.length > 0 && weekdays.length > 0 &&
        months.every((month) => weekdays.some((weekday) => hasFutureAvailabilityDate(year, month, weekday, now))) &&
        weekdays.every((weekday) => months.some((month) => hasFutureAvailabilityDate(year, month, weekday, now)));
}
