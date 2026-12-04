import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DatePicker } from './date-picker';
import { isAvailableBookingDay } from '../../../screens/booking/booking-form.utils';

function dayButtons(fixture: ComponentFixture<DatePicker>): HTMLButtonElement[] {
  return Array.from(fixture.nativeElement.querySelectorAll('.date-picker__day:not(.date-picker__day--empty)'));
}

function availableDayButtons(fixture: ComponentFixture<DatePicker>): HTMLButtonElement[] {
  return Array.from(
    fixture.nativeElement.querySelectorAll(
      '.date-picker__day:not(.date-picker__day--empty):not(.date-picker__day--disabled)'
    )
  );
}

describe('DatePicker', () => {
  let fixture: ComponentFixture<DatePicker>;
  let component: DatePicker;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DatePicker]
    }).compileComponents();

    fixture = TestBed.createComponent(DatePicker);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders a grid of day buttons for the current month', () => {
    expect(dayButtons(fixture).length).toBeGreaterThan(0);
  });

  it('disables days rejected by isDateAvailable and renders them struck-through', () => {
    fixture.componentRef.setInput('isDateAvailable', isAvailableBookingDay);
    fixture.detectChanges();

    const disabledButtons = fixture.nativeElement.querySelectorAll('.date-picker__day--disabled');
    expect(disabledButtons.length).toBeGreaterThan(0);
    expect((disabledButtons[0] as HTMLButtonElement).disabled).toBe(true);
  });

  it('does not update the value when a disabled day is clicked', () => {
    fixture.componentRef.setInput('isDateAvailable', () => false);
    fixture.detectChanges();

    const [firstDay] = dayButtons(fixture);
    firstDay.click();
    fixture.detectChanges();

    expect(component.value()).toBe('');
  });

  it('selects an available day and emits selected', () => {
    fixture.componentRef.setInput('isDateAvailable', () => true);
    fixture.detectChanges();

    const selectedSpy = vi.fn();
    component.selected.subscribe(selectedSpy);

    const [firstAvailableDay] = availableDayButtons(fixture);
    firstAvailableDay.click();
    fixture.detectChanges();

    expect(component.value()).not.toBe('');
    expect(selectedSpy).toHaveBeenCalled();
  });

  it('navigates to the next and previous month', () => {
    const initialLabel = (component as any).monthLabel();
    (component as any).goToNextMonth();
    fixture.detectChanges();
    expect((component as any).monthLabel()).not.toBe(initialLabel);

    (component as any).goToPreviousMonth();
    fixture.detectChanges();
    expect((component as any).monthLabel()).toBe(initialLabel);
  });

  it('does not allow navigating before the current month', () => {
    expect((component as any).canGoToPreviousMonth()).toBe(false);
  });
});
