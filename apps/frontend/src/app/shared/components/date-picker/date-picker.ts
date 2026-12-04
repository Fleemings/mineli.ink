import { ChangeDetectionStrategy, Component, computed, inject, input, model, output, signal } from '@angular/core';
import { I18nService } from '../../../core/services/i18n/i18n.service';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import {
  DatePickerDayCell,
  parseIsoDateUtc,
  startOfMonthUtc,
  startOfTodayUtc,
  toIsoDate
} from './date-picker.model';

/**
 * Accessible inline month-grid date picker. Unlike a native `<input type="date">`, every
 * day cell is a real DOM button, so dates rejected by `isDateAvailable` (or simply in the
 * past) can be rendered disabled/struck-through instead of only failing validation after
 * the fact.
 *
 * Two-way bind the ISO (`yyyy-MM-dd`) selection via `[(value)]`. Month/weekday labels are
 * derived from the active `I18nService` locale via `Intl.DateTimeFormat`, so no extra
 * translation keys are needed for them.
 */
@Component({
  selector: 'app-date-picker',
  standalone: true,
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './date-picker.html',
  styleUrl: './date-picker.sass'
})
export class DatePicker {
  private readonly i18n = inject(I18nService);

  readonly ariaLabelledBy = input<string | null>(null);
  /** Predicate deciding whether a given UTC-midnight date can be selected. Defaults to "always available". */
  readonly isDateAvailable = input<(date: Date) => boolean>(() => true);

  /** Selected date as an ISO `yyyy-MM-dd` string, matching the native date-input format. */
  readonly value = model<string>('');

  /** Emits whenever the user selects a day, so consumers can mark the bound field as touched. */
  readonly selected = output<void>();

  private readonly today = startOfTodayUtc();

  protected readonly viewMonth = signal<Date>(this.resolveInitialViewMonth());

  protected readonly monthLabel = computed(() =>
    new Intl.DateTimeFormat(this.i18n.locale(), { month: 'long', year: 'numeric' }).format(
      this.viewMonth()
    )
  );

  protected readonly weekdayLabels = computed(() => {
    const formatter = new Intl.DateTimeFormat(this.i18n.locale(), { weekday: 'short' });
    // 2023-01-01 was a Sunday (UTC); used purely as a stable reference week to format labels.
    return Array.from({ length: 7 }, (_, index) =>
      formatter.format(new Date(Date.UTC(2023, 0, 1 + index)))
    );
  });

  protected readonly canGoToPreviousMonth = computed(() => {
    const month = this.viewMonth();
    const lastDayOfPreviousMonth = new Date(
      Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 0)
    );
    return lastDayOfPreviousMonth.getTime() >= this.today.getTime();
  });

  protected readonly calendarCells = computed<(DatePickerDayCell | null)[]>(() => {
    const monthStart = this.viewMonth();
    const year = monthStart.getUTCFullYear();
    const month = monthStart.getUTCMonth();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const leadingBlanks = monthStart.getUTCDay();
    const selectedIso = this.value();
    const isAvailable = this.isDateAvailable();

    const cells: (DatePickerDayCell | null)[] = Array.from({ length: leadingBlanks }, () => null);
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(Date.UTC(year, month, day));
      const iso = toIsoDate(date);
      cells.push({
        iso,
        day,
        disabled: date.getTime() < this.today.getTime() || !isAvailable(date),
        selected: iso === selectedIso,
        today: date.getTime() === this.today.getTime()
      });
    }
    return cells;
  });

  protected goToPreviousMonth(): void {
    if (!this.canGoToPreviousMonth()) {
      return;
    }
    const month = this.viewMonth();
    this.viewMonth.set(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() - 1, 1)));
  }

  protected goToNextMonth(): void {
    const month = this.viewMonth();
    this.viewMonth.set(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1)));
  }

  protected selectDate(cell: DatePickerDayCell): void {
    if (cell.disabled) {
      return;
    }
    this.value.set(cell.iso);
    this.selected.emit();
  }

  private resolveInitialViewMonth(): Date {
    const parsed = parseIsoDateUtc(this.value());
    return startOfMonthUtc(parsed ?? this.today);
  }
}
