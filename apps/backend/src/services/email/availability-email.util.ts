import { Availability } from '../../contracts/availability.contract';

export function formatAvailability(value: Availability): string {
    const months = value.availabilityMonths.map((month) =>
        new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' })
            .format(new Date(Date.UTC(value.availabilityYear, month - 1, 1))),
    ).join(', ');
    const weekdayLabels: Record<number, string> = { 2: 'terça-feira', 3: 'quarta-feira', 5: 'sexta-feira', 6: 'sábado' };
    const weekdays = value.availabilityWeekdays.map((day) => weekdayLabels[day]).join(', ');
    const periods = value.availabilityDayPeriods.map((period) => period === 'morning' ? 'manhã' : 'tarde').join(', ');
    return `Ano ${value.availabilityYear} | Meses: ${months} | Dias: ${weekdays} | Períodos: ${periods}`;
}
