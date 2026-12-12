import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  input,
  output,
  signal
} from '@angular/core';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import {
  AvailabilityDayPeriodValue,
  AvailabilityDropdown,
  AvailabilityFieldLabelKeys,
  AvailabilitySelection,
  AvailabilityWeekdayValue
} from './availability-selector.model';
import {
  ALLOWED_AVAILABILITY_WEEKDAYS,
  AVAILABILITY_DAY_PERIOD_OPTIONS,
  AVAILABILITY_MONTH_OPTIONS,
  AVAILABILITY_WEEKDAY_OPTIONS,
  getAvailabilityValidationErrorCode,
  hasRemainingDateForMonthWeekday,
  inferAvailabilityYear
} from './availability-selector.utils';

const DEFAULT_LABEL_KEYS: AvailabilityFieldLabelKeys = {
  months: 'booking.form.fields.availabilityMonths',
  weekdays: 'booking.form.fields.availabilityWeekdays',
  dayPeriods: 'booking.form.fields.availabilityDayPeriods'
};

@Component({
  selector: 'app-availability-selector',
  standalone: true,
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './availability-selector.html',
  styleUrl: './availability-selector.sass'
})
export class AvailabilitySelector {
  readonly value = input.required<AvailabilitySelection>();
  readonly labels = input<AvailabilityFieldLabelKeys>(DEFAULT_LABEL_KEYS);
  readonly hintKey = input('booking.form.hints.availabilityMultiSelect');
  readonly placeholderKey = input('shared.availabilitySelector.placeholder');
  readonly selectAllLabelKey = input('booking.form.options.selectAll');
  readonly errorsPrefix = input('booking.form.errors.availability');
  readonly today = input(new Date());

  readonly valueChange = output<AvailabilitySelection>();

  protected readonly monthOptions = AVAILABILITY_MONTH_OPTIONS;
  protected readonly weekdayOptions = AVAILABILITY_WEEKDAY_OPTIONS;
  protected readonly dayPeriodOptions = AVAILABILITY_DAY_PERIOD_OPTIONS;
  protected readonly openDropdown = signal<AvailabilityDropdown | null>(null);
  protected readonly touched = signal(false);
  protected readonly selectedMonthLabelKeys = computed(() =>
    this.monthOptions
      .filter((option) => this.value().availabilityMonths.includes(option.value))
      .map((option) => option.labelKey)
  );
  protected readonly selectedWeekdayLabelKeys = computed(() =>
    this.weekdayOptions
      .filter((option) => this.value().availabilityWeekdays.includes(option.value))
      .map((option) => option.labelKey)
  );
  protected readonly selectedDayPeriodLabelKeys = computed(() =>
    this.dayPeriodOptions
      .filter((option) => this.value().availabilityDayPeriods.includes(option.value))
      .map((option) => option.labelKey)
  );
  protected readonly errorMessageKey = computed(() => {
    if (!this.touched()) {
      return null;
    }

    const errorCode = getAvailabilityValidationErrorCode(this.value(), this.today());
    return errorCode ? `${this.errorsPrefix()}.${errorCode}` : null;
  });

  markAsTouched(): void {
    this.touched.set(true);
  }

  resetTouched(): void {
    this.touched.set(false);
    this.openDropdown.set(null);
  }

  hasError(): boolean {
    return getAvailabilityValidationErrorCode(this.value(), this.today()) !== null;
  }

  protected toggleDropdown(dropdown: AvailabilityDropdown): void {
    this.openDropdown.update((current) => (current === dropdown ? null : dropdown));
  }

  protected isDropdownOpen(dropdown: AvailabilityDropdown): boolean {
    return this.openDropdown() === dropdown;
  }

  protected isMonthSelected(month: number): boolean {
    return this.value().availabilityMonths.includes(month);
  }

  protected isWeekdaySelected(weekday: AvailabilityWeekdayValue): boolean {
    return this.value().availabilityWeekdays.includes(weekday);
  }

  protected isDayPeriodSelected(dayPeriod: AvailabilityDayPeriodValue): boolean {
    return this.value().availabilityDayPeriods.includes(dayPeriod);
  }

  protected isWeekdayDisabled(weekday: AvailabilityWeekdayValue): boolean {
    const months = this.value().availabilityMonths;
    if (months.length === 0) {
      return false;
    }

    const year = inferAvailabilityYear(
      months,
      this.value().availabilityWeekdays.length > 0 ? this.value().availabilityWeekdays : [weekday],
      this.today()
    );

    return !months.some((month) =>
      hasRemainingDateForMonthWeekday(year, month, weekday, this.today())
    );
  }

  protected isAllMonthsSelected(): boolean {
    return this.value().availabilityMonths.length === this.monthOptions.length;
  }

  protected isAllWeekdaysSelected(): boolean {
    const selectableWeekdays = this.weekdayOptions
      .filter((weekday) => !this.isWeekdayDisabled(weekday.value))
      .map((weekday) => weekday.value);
    if (selectableWeekdays.length === 0) {
      return false;
    }

    return selectableWeekdays.every((weekday) =>
      this.value().availabilityWeekdays.includes(weekday)
    );
  }

  protected isAllDayPeriodsSelected(): boolean {
    return this.value().availabilityDayPeriods.length === this.dayPeriodOptions.length;
  }

  protected onMonthChanged(event: Event): void {
    this.touched.set(true);
    const inputElement = event.target as HTMLInputElement;
    const month = Number.parseInt(inputElement.value, 10);
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      return;
    }

    const months = inputElement.checked
      ? [...new Set([...this.value().availabilityMonths, month])].sort((a, b) => a - b)
      : this.value().availabilityMonths.filter((selected) => selected !== month);
    this.emitValue({ availabilityMonths: months });
  }

  protected onWeekdayChanged(event: Event): void {
    this.touched.set(true);
    const inputElement = event.target as HTMLInputElement;
    const weekday = Number.parseInt(inputElement.value, 10) as AvailabilityWeekdayValue;
    if (!ALLOWED_AVAILABILITY_WEEKDAYS.includes(weekday)) {
      return;
    }

    const weekdays = inputElement.checked
      ? [...new Set([...this.value().availabilityWeekdays, weekday])].sort((a, b) => a - b)
      : this.value().availabilityWeekdays.filter((selected) => selected !== weekday);
    this.emitValue({ availabilityWeekdays: weekdays });
  }

  protected onDayPeriodChanged(event: Event): void {
    this.touched.set(true);
    const inputElement = event.target as HTMLInputElement;
    const dayPeriod = inputElement.value as AvailabilityDayPeriodValue;
    const isAllowed = this.dayPeriodOptions.some((option) => option.value === dayPeriod);
    if (!isAllowed) {
      return;
    }

    const dayPeriods = inputElement.checked
      ? [...new Set([...this.value().availabilityDayPeriods, dayPeriod])]
      : this.value().availabilityDayPeriods.filter((selected) => selected !== dayPeriod);
    this.emitValue({ availabilityDayPeriods: dayPeriods });
  }

  protected clearSelection(field: AvailabilityDropdown, event: MouseEvent): void {
    this.consumePointerEvent(event);
    this.touched.set(true);
    this.emitSelection(field, []);
  }

  protected toggleAllMonths(event: MouseEvent): void {
    this.toggleAllSelection(
      'months',
      this.isAllMonthsSelected(),
      this.monthOptions.map((option) => option.value),
      event
    );
  }

  protected toggleAllWeekdays(event: MouseEvent): void {
    this.toggleAllSelection(
      'weekdays',
      this.isAllWeekdaysSelected(),
      this.getSelectableWeekdays(),
      event
    );
  }

  protected toggleAllDayPeriods(event: MouseEvent): void {
    this.toggleAllSelection(
      'dayPeriods',
      this.isAllDayPeriodsSelected(),
      this.dayPeriodOptions.map((option) => option.value),
      event
    );
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('.availability-selector__multi-select')) {
      return;
    }
    this.openDropdown.set(null);
  }

  private emitValue(
    partial: Partial<
      Pick<
        AvailabilitySelection,
        'availabilityMonths' | 'availabilityWeekdays' | 'availabilityDayPeriods'
      >
    >
  ): void {
    this.valueChange.emit({
      ...this.value(),
      ...partial
    });
  }

  private consumePointerEvent(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
  }

  private getSelectableWeekdays(): AvailabilityWeekdayValue[] {
    return this.weekdayOptions
      .filter((weekday) => !this.isWeekdayDisabled(weekday.value))
      .map((weekday) => weekday.value);
  }

  private emitSelection(
    field: AvailabilityDropdown,
    selection: number[] | AvailabilityWeekdayValue[] | AvailabilityDayPeriodValue[]
  ): void {
    if (field === 'months') {
      this.emitValue({ availabilityMonths: selection as number[] });
      return;
    }

    if (field === 'weekdays') {
      this.emitValue({ availabilityWeekdays: selection as AvailabilityWeekdayValue[] });
      return;
    }

    this.emitValue({ availabilityDayPeriods: selection as AvailabilityDayPeriodValue[] });
  }

  private toggleAllSelection(
    field: AvailabilityDropdown,
    isAllSelected: boolean,
    allValues: number[] | AvailabilityWeekdayValue[] | AvailabilityDayPeriodValue[],
    event: MouseEvent
  ): void {
    this.consumePointerEvent(event);
    this.touched.set(true);
    this.emitSelection(field, isAllSelected ? [] : allValues);
    this.closeDropdownWithFocusOut();
  }

  private closeDropdownWithFocusOut(): void {
    this.openDropdown.set(null);

    const activeElement = globalThis.document?.activeElement;
    if (
      activeElement instanceof HTMLElement &&
      activeElement.closest('.availability-selector__multi-select')
    ) {
      activeElement.blur();
    }
  }
}
