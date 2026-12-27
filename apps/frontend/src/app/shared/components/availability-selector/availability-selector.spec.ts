import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { AvailabilitySelection } from './availability-selector.model';
import { AvailabilitySelector } from './availability-selector';

@Component({
  standalone: true,
  imports: [AvailabilitySelector],
  template: `
    <app-availability-selector
      [value]="value()"
      [today]="today()"
      (valueChange)="onValueChange($event)"
    />
  `
})
class HostComponent {
  readonly today = signal<Date | null>(new Date('2026-01-01T12:00:00Z'));
  readonly value = signal<AvailabilitySelection>({
    availabilityYear: 2026,
    availabilityMonths: [],
    availabilityWeekdays: [],
    availabilityDayPeriods: []
  });

  onValueChange(nextValue: AvailabilitySelection): void {
    this.value.set(nextValue);
  }
}

describe('AvailabilitySelector', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('opens the months dropdown and closes it after select-all click', () => {
    const controls = fixture.nativeElement.querySelectorAll(
      '.availability-selector__control--multiselect'
    ) as NodeListOf<HTMLButtonElement>;
    controls[0].click();
    fixture.detectChanges();

    let dropdown = fixture.nativeElement.querySelectorAll(
      '.availability-selector__multi-options'
    ) as NodeListOf<HTMLElement>;
    expect(dropdown.length).toBe(1);

    const selectAll = dropdown[0].querySelector(
      '.availability-selector__multi-select-all'
    ) as HTMLLabelElement;
    selectAll.click();
    fixture.detectChanges();

    expect(host.value().availabilityMonths.length).toBe(12);
    dropdown = fixture.nativeElement.querySelectorAll(
      '.availability-selector__multi-options'
    ) as NodeListOf<HTMLElement>;
    expect(dropdown.length).toBe(0);
  });

  it('clears selected months from clear icon action', () => {
    host.value.set({
      availabilityYear: 2026,
      availabilityMonths: [1, 2, 3],
      availabilityWeekdays: [],
      availabilityDayPeriods: []
    });
    fixture.detectChanges();

    const clearButtons = fixture.nativeElement.querySelectorAll(
      '.availability-selector__multi-clear'
    ) as NodeListOf<HTMLButtonElement>;
    clearButtons[0].click();
    fixture.detectChanges();

    expect(host.value().availabilityMonths).toEqual([]);
  });

  it.each([
    { controlIndex: 0, field: 'availabilityMonths', selected: [1] },
    { controlIndex: 1, field: 'availabilityWeekdays', selected: [2] },
    { controlIndex: 2, field: 'availabilityDayPeriods', selected: ['morning'] }
  ] as const)(
    'toggles $field once from the option name, row or checkbox',
    ({ controlIndex, field, selected }) => {
      const controls = fixture.nativeElement.querySelectorAll(
        '.availability-selector__control--multiselect'
      ) as NodeListOf<HTMLButtonElement>;
      const control = controls[controlIndex];
      control.focus();
      control.click();
      fixture.detectChanges();

      const row = fixture.nativeElement.querySelector(
        '.availability-selector__multi-option'
      ) as HTMLLabelElement;
      const name = row.querySelector('span') as HTMLSpanElement;
      const checkbox = row.querySelector('input') as HTMLInputElement;

      const pointerDown = new PointerEvent('pointerdown', { bubbles: true, cancelable: true });
      name.dispatchEvent(pointerDown);
      if (!pointerDown.defaultPrevented) {
        control.dispatchEvent(
          new FocusEvent('focusout', { bubbles: true, relatedTarget: fixture.nativeElement })
        );
        fixture.detectChanges();
      }
      expect(fixture.nativeElement.querySelector('.availability-selector__multi-option')).toBe(row);
      name.click();
      fixture.detectChanges();
      expect(host.value()[field]).toEqual(selected);
      expect(checkbox.checked).toBe(true);

      row.click();
      fixture.detectChanges();
      expect(host.value()[field]).toEqual([]);
      expect(checkbox.checked).toBe(false);

      const checkboxPointerDown = new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true
      });
      checkbox.dispatchEvent(checkboxPointerDown);
      expect(checkboxPointerDown.defaultPrevented).toBe(false);
      checkbox.click();
      fixture.detectChanges();
      expect(host.value()[field]).toEqual(selected);
      expect(checkbox.checked).toBe(true);
    }
  );

  it('does not select a disabled weekday from its name or row', () => {
    host.today.set(new Date('2026-12-29T12:00:00Z'));
    host.value.set({
      availabilityYear: 2026,
      availabilityMonths: [12],
      availabilityWeekdays: [],
      availabilityDayPeriods: []
    });
    fixture.detectChanges();
    const controls = fixture.nativeElement.querySelectorAll(
      '.availability-selector__control--multiselect'
    ) as NodeListOf<HTMLButtonElement>;
    controls[1].click();
    fixture.detectChanges();
    const row = fixture.nativeElement.querySelector(
      '.availability-selector__multi-option'
    ) as HTMLLabelElement;
    const checkbox = row.querySelector('input') as HTMLInputElement;
    expect(checkbox.disabled).toBe(true);
    const onValueChange = vi.spyOn(host, 'onValueChange');

    (row.querySelector('span') as HTMLSpanElement).click();
    row.click();
    checkbox.click();
    fixture.detectChanges();

    expect(host.value().availabilityWeekdays).toEqual([]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('closes the dropdown when focus moves outside the selector', () => {
    const controls = fixture.nativeElement.querySelectorAll(
      '.availability-selector__control--multiselect'
    ) as NodeListOf<HTMLButtonElement>;
    controls[0].click();
    fixture.detectChanges();
    const checkbox = fixture.nativeElement.querySelector(
      '.availability-selector__multi-option input'
    ) as HTMLInputElement;
    checkbox.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body })
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.availability-selector__multi-options')).toBeNull();
  });

  it('shows placeholder in all selectors when there is no selection', () => {
    const placeholders = fixture.nativeElement.querySelectorAll(
      '.availability-selector__placeholder'
    ) as NodeListOf<HTMLElement>;

    expect(placeholders.length).toBe(3);
    for (const placeholder of placeholders) {
      expect(placeholder.textContent?.trim().length).toBeGreaterThan(0);
    }
  });

  it('only offers future dates and disables incompatible weekdays', () => {
    host.today.set(new Date('2026-12-29T12:00:00Z'));
    host.value.set({
      availabilityYear: 2026,
      availabilityMonths: [12],
      availabilityWeekdays: [],
      availabilityDayPeriods: []
    });
    fixture.detectChanges();
    const controls = fixture.nativeElement.querySelectorAll(
      '.availability-selector__control--multiselect'
    ) as NodeListOf<HTMLButtonElement>;
    controls[0].click();
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelectorAll('.availability-selector__multi-option')
    ).toHaveLength(1);
    controls[1].click();
    fixture.detectChanges();
    const weekdays = fixture.nativeElement.querySelectorAll(
      '.availability-selector__multi-option input'
    ) as NodeListOf<HTMLInputElement>;
    expect(
      Array.from(weekdays)
        .filter((input) => !input.disabled)
        .map((input) => input.value)
    ).toEqual(['3']);
  });

  it('shows the no-dates error on the last day of the year', () => {
    host.today.set(new Date('2026-12-31T12:00:00Z'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.availability-selector__error')).toBeTruthy();
  });

  it('revalidates selections when a suspended page regains focus on a new UTC day', () => {
    try {
      host.today.set(null);
      host.value.set({
        availabilityYear: 2026,
        availabilityMonths: [2],
        availabilityWeekdays: [6],
        availabilityDayPeriods: ['morning']
      });
      vi.setSystemTime(new Date('2026-02-27T12:00:00Z'));
      window.dispatchEvent(new Event('focus'));
      fixture.detectChanges();
      expect(host.value().availabilityMonths).toEqual([2]);
      vi.setSystemTime(new Date('2026-02-28T12:00:00Z'));
      window.dispatchEvent(new Event('focus'));
      fixture.detectChanges();
      expect(host.value().availabilityMonths).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
});
