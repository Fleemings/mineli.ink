import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';

import { AvailabilityWeekdayValue } from '../../../shared/components/availability-selector/availability-selector.model';
import { Flash } from '../flashes.model';
import { FlashRequestModal } from './flash-request-modal';
import { AuthService } from '../../../core/services/auth/auth.service';

const SAMPLE_FLASH: Flash = {
  id: 'flash-1',
  name: 'Borboleta',
  imageUrls: ['/img.jpg'],
  size: '6cm',
  price: 250,
  status: 'available'
};

describe('FlashRequestModal', () => {
  let fixture: ComponentFixture<FlashRequestModal>;
  let component: FlashRequestModal;
  const userSignal = signal<{ name: string; email: string } | null>(null);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FlashRequestModal],
      providers: [
        {
          provide: AuthService,
          useValue: {
            user: userSignal.asReadonly()
          }
        }
      ]
    }).compileComponents();

    vi.setSystemTime(new Date('2026-01-01T12:00:00Z'));
    userSignal.set(null);
    fixture = TestBed.createComponent(FlashRequestModal);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('flash', SAMPLE_FLASH);
    fixture.detectChanges();
  });
  afterEach(() => vi.useRealTimers());

  function getDialog(): HTMLDialogElement {
    return fixture.nativeElement.querySelector('dialog');
  }

  it('opens when a flash is provided and closes when flash is cleared', () => {
    expect(getDialog().open).toBe(true);

    fixture.componentRef.setInput('flash', null);
    fixture.detectChanges();

    expect(getDialog().open).toBe(false);
  });

  it('does not emit submission when form is invalid', () => {
    const submittedSpy = vi.fn();
    component.submitted.subscribe(submittedSpy);

    const submitEvent = new Event('submit', { cancelable: true });
    (component as any).onSubmit(submitEvent);

    expect(submittedSpy).not.toHaveBeenCalled();
  });

  it('shows an accessible spinner and disables submission while submitting', () => {
    fixture.componentRef.setInput('submitting', true);
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button[type="submit"]');
    expect(button.disabled).toBe(true);
    expect(button.querySelector('[role="status"] .spinner-border')).toBeTruthy();
    expect(button.querySelector('.visually-hidden')?.textContent?.trim()).toBeTruthy();
  });

  it('emits normalized payload on valid submission', () => {
    const submittedSpy = vi.fn();
    component.submitted.subscribe(submittedSpy);

    const model = {
      name: 'Jane Doe',
      email: 'jane@example.com',
      phoneNumber: '+55 11 99999-0000',
      availabilityYear: new Date().getUTCFullYear(),
      availabilityMonths: [12],
      availabilityWeekdays: [2] as AvailabilityWeekdayValue[],
      availabilityDayPeriods: ['morning'] as const
    };
    (component as any).formModel.set(model);
    fixture.detectChanges();

    const submitEvent = new Event('submit', { cancelable: true });
    (component as any).onSubmit(submitEvent);

    expect(submittedSpy).toHaveBeenCalledWith({
      name: 'Jane Doe',
      email: 'jane@example.com',
      phoneNumber: '+55 11 99999-0000',
      availabilityYear: model.availabilityYear,
      availabilityMonths: [12],
      availabilityWeekdays: [2] as AvailabilityWeekdayValue[],
      availabilityDayPeriods: ['morning']
    });
  });

  it('dismisses on escape key', () => {
    const closedSpy = vi.fn();
    component.closed.subscribe(closedSpy);

    const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    getDialog().dispatchEvent(event);
    fixture.detectChanges();

    expect(closedSpy).toHaveBeenCalledTimes(1);
    expect(getDialog().open).toBe(false);
  });

  it('updates model when availability selection changes', () => {
    (component as any).onAvailabilityChanged({
      availabilityYear: 2027,
      availabilityMonths: [1, 2],
      availabilityWeekdays: [2, 5],
      availabilityDayPeriods: ['afternoon']
    });

    expect((component as any).formModel().availabilityMonths).toEqual([1, 2]);
    expect((component as any).formModel().availabilityWeekdays).toEqual([2, 5]);
    expect((component as any).formModel().availabilityDayPeriods).toEqual(['afternoon']);
  });

  it('prefills name and email from authenticated user while keeping fields editable', () => {
    userSignal.set({ name: 'Logged User', email: 'logged@example.com' });
    fixture.componentRef.setInput('flash', null);
    fixture.detectChanges();

    fixture.componentRef.setInput('flash', SAMPLE_FLASH);
    fixture.detectChanges();

    expect((component as any).formModel().name).toBe('Logged User');
    expect((component as any).formModel().email).toBe('logged@example.com');

    (component as any).formModel.update((current: any) => ({
      ...current,
      name: 'Edited Name',
      email: 'edited@example.com'
    }));

    expect((component as any).formModel().name).toBe('Edited Name');
    expect((component as any).formModel().email).toBe('edited@example.com');
  });
});
