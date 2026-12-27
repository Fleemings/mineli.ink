import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  PLATFORM_ID,
  computed,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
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
  isMonthSelectableForYear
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
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  readonly value = input.required<AvailabilitySelection>();
  readonly labels = input<AvailabilityFieldLabelKeys>(DEFAULT_LABEL_KEYS);
  readonly hintKey = input('booking.form.hints.availabilityMultiSelect');
  readonly placeholderKey = input('shared.availabilitySelector.placeholder');
  readonly selectAllLabelKey = input('booking.form.options.selectAll');
  readonly errorsPrefix = input('booking.form.errors.availability');
  private readonly clock = signal(new Date());
  readonly today = input<Date | null>(null);

  readonly valueChange = output<AvailabilitySelection>();

  protected readonly monthOptions = AVAILABILITY_MONTH_OPTIONS;
  protected readonly selectableMonths = computed(() =>
    this.monthOptions.filter((month) =>
      isMonthSelectableForYear(this.currentDate().getUTCFullYear(), month.value, this.currentDate())
    )
  );
  protected readonly weekdayOptions = AVAILABILITY_WEEKDAY_OPTIONS;
  protected readonly dayPeriodOptions = AVAILABILITY_DAY_PERIOD_OPTIONS;
  protected readonly openDropdown = signal<AvailabilityDropdown | null>(null);
  protected readonly touched = signal(false);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      let timer: ReturnType<typeof setTimeout>;
      const schedule = () => {
        const now = new Date();
        const nextDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
        timer = setTimeout(
          () => {
            this.clock.set(new Date());
            this.emitValue({});
            schedule();
          },
          nextDay - now.getTime() + 50
        );
      };
      schedule();
      this.destroyRef.onDestroy(() => clearTimeout(timer));
    }
  }

  private currentDate(): Date {
    return this.today() ?? this.clock();
  }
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
    if (this.selectableMonths().length === 0) {
      return `${this.errorsPrefix()}.noFutureDates`;
    }
    if (!this.touched()) {
      return null;
    }

    const errorCode = getAvailabilityValidationErrorCode(this.value(), this.currentDate());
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
    return getAvailabilityValidationErrorCode(this.value(), this.today() ?? new Date()) !== null;
  }

  protected toggleDropdown(dropdown: AvailabilityDropdown): void {
    this.openDropdown.update((current) => (current === dropdown ? null : dropdown));
  }

  protected isDropdownOpen(dropdown: AvailabilityDropdown): boolean {
    return this.openDropdown() === dropdown;
  }

  protected onOptionsPointerDown(event: PointerEvent): void {
    if (!(event.target instanceof HTMLInputElement)) {
      event.preventDefault();
    }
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
    const months = this.value().availabilityMonths.length
      ? this.value().availabilityMonths
      : this.selectableMonths().map((option) => option.value);
    const year = this.currentDate().getUTCFullYear();
    return !months.some((month) =>
      hasRemainingDateForMonthWeekday(year, month, weekday, this.currentDate())
    );
  }

  protected isMonthDisabled(month: number): boolean {
    const weekdays = this.value().availabilityWeekdays;
    return (
      weekdays.length > 0 &&
      !weekdays.some((weekday) =>
        hasRemainingDateForMonthWeekday(
          this.currentDate().getUTCFullYear(),
          month,
          weekday,
          this.currentDate()
        )
      )
    );
  }

  protected isAllMonthsSelected(): boolean {
    const months = this.getSelectableMonths();
    return (
      months.length > 0 && months.every((month) => this.value().availabilityMonths.includes(month))
    );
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

  protected toggleAllMonths(event: Event): void {
    this.toggleAllSelection(
      'months',
      this.isAllMonthsSelected(),
      this.getSelectableMonths(),
      event
    );
  }

  protected toggleAllWeekdays(event: Event): void {
    this.toggleAllSelection(
      'weekdays',
      this.isAllWeekdaysSelected(),
      this.getSelectableWeekdays(),
      event
    );
  }

  protected toggleAllDayPeriods(event: Event): void {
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

  @HostListener('window:focus')
  protected onWindowFocus(): void {
    if (this.today()) return;
    const now = new Date();
    const previous = this.clock();
    this.clock.set(now);
    if (now.toISOString().slice(0, 10) !== previous.toISOString().slice(0, 10)) {
      this.emitValue({});
    }
  }

  @HostListener('focusout', ['$event'])
  protected onFocusOut(event: FocusEvent): void {
    const nextTarget = event.relatedTarget;
    // A label click can blur the trigger before activating its checkbox.
    if (
      nextTarget === null ||
      (nextTarget instanceof Node && this.elementRef.nativeElement.contains(nextTarget))
    ) {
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
    const today = this.today() ?? new Date();
    const next = {
      ...this.value(),
      ...partial,
      availabilityYear: today.getUTCFullYear()
    };
    const months = next.availabilityMonths.filter(
      (month) =>
        isMonthSelectableForYear(next.availabilityYear, month, today) &&
        (next.availabilityWeekdays.length === 0 ||
          next.availabilityWeekdays.some((weekday) =>
            hasRemainingDateForMonthWeekday(next.availabilityYear, month, weekday, today)
          ))
    );
    const weekdays = next.availabilityWeekdays.filter(
      (weekday) =>
        months.length === 0 ||
        months.some((month) =>
          hasRemainingDateForMonthWeekday(next.availabilityYear, month, weekday, today)
        )
    );
    this.valueChange.emit({ ...next, availabilityMonths: months, availabilityWeekdays: weekdays });
  }

  private consumePointerEvent(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
  }

  protected getSelectableWeekdays(): AvailabilityWeekdayValue[] {
    return this.weekdayOptions
      .filter((weekday) => !this.isWeekdayDisabled(weekday.value))
      .map((weekday) => weekday.value);
  }

  protected getSelectableMonths(): number[] {
    return this.selectableMonths()
      .filter((month) => !this.isMonthDisabled(month.value))
      .map((month) => month.value);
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
    event: Event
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
