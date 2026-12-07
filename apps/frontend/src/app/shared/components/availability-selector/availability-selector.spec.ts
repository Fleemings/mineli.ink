import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import {
  AvailabilitySelection
} from './availability-selector.model';
import { AvailabilitySelector } from './availability-selector';

@Component({
  standalone: true,
  imports: [AvailabilitySelector],
  template: `
    <app-availability-selector [value]="value()" (valueChange)="onValueChange($event)" />
  `
})
class HostComponent {
  readonly value = signal<AvailabilitySelection>({
    availabilityYear: 2027,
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
      availabilityYear: 2027,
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

  it('shows placeholder in all selectors when there is no selection', () => {
    const placeholders = fixture.nativeElement.querySelectorAll(
      '.availability-selector__placeholder'
    ) as NodeListOf<HTMLElement>;

    expect(placeholders.length).toBe(3);
    for (const placeholder of placeholders) {
      expect(placeholder.textContent?.trim().length).toBeGreaterThan(0);
    }
  });
});
