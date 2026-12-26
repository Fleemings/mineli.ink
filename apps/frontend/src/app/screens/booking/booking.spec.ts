import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { Booking } from './booking';
import { BookingService } from '../../core/services/booking/booking.service';

function createFakeFile(name: string): File {
  return new File(['fake-content'], name, { type: 'image/jpeg' });
}

function fillValidForm(component: Booking): void {
  (component as any).bookingForm.name().value.set('Jane Doe');
  (component as any).bookingForm.email().value.set('jane@example.com');
  (component as any).bookingForm.placement().value.set('Antebraço interno');
  (component as any).bookingForm.approximateSize().value.set('7-10');
  (component as any).referenceImageFiles.set([createFakeFile('ref-1.jpg')]);
  (component as any).placementPhotoFiles.set([createFakeFile('placement-1.jpg')]);
  (component as any).bookingModel.set({
    ...(component as any).bookingModel(),
    availabilityMonths: [1],
    availabilityWeekdays: [2, 5],
    availabilityDayPeriods: ['morning']
  });
}

function createSubmitEvent(): Event {
  return { preventDefault: () => undefined } as unknown as Event;
}

describe('Booking', () => {
  let component: Booking;
  let fixture: ComponentFixture<Booking>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Booking],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    vi.setSystemTime(new Date('2026-01-01T12:00:00Z'));
    fixture = TestBed.createComponent(Booking);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });
  afterEach(() => vi.useRealTimers());

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('starts on step 1 with 0% progress', () => {
    expect((component as any).currentStep()).toBe(1);
    expect((component as any).progressPercent()).toBe(0);
  });

  it('does not advance past step 1 when required fields are empty', () => {
    (component as any).goToNextStep();
    expect((component as any).currentStep()).toBe(1);
  });

  it('advances to step 2 once name and email are valid', () => {
    (component as any).bookingForm.name().value.set('Jane Doe');
    (component as any).bookingForm.email().value.set('jane@example.com');

    (component as any).goToNextStep();

    expect((component as any).currentStep()).toBe(2);
  });

  it('flags step-2 errors when fewer than 1 reference image is selected', () => {
    (component as any).referenceImageFiles.set([]);

    expect((component as any).hasStepErrors(2)).toBe(true);
  });

  it('does not flag step-2 errors for valid fields, 1 to 5 reference images and a placement photo', () => {
    (component as any).bookingForm.placement().value.set('Antebraço interno');
    (component as any).bookingForm.approximateSize().value.set('7-10');
    const files = [createFakeFile('ref-1.jpg'), createFakeFile('ref-2.jpg')];
    (component as any).referenceImageFiles.set(files);
    (component as any).placementPhotoFiles.set([createFakeFile('placement-1.jpg')]);

    expect((component as any).hasStepErrors(2)).toBe(false);
  });

  it('flags step-2 errors when the placement photo is missing', () => {
    (component as any).bookingForm.placement().value.set('Antebraço interno');
    (component as any).bookingForm.approximateSize().value.set('7-10');
    (component as any).referenceImageFiles.set([createFakeFile('ref-1.jpg')]);
    (component as any).placementPhotoFiles.set([]);

    expect((component as any).hasStepErrors(2)).toBe(true);
  });

  it('flags step-3 errors when availability selections are missing', () => {
    (component as any).bookingModel.set({
      ...(component as any).bookingModel(),
      availabilityMonths: [],
      availabilityWeekdays: [],
      availabilityDayPeriods: []
    });

    expect((component as any).hasStepErrors(3)).toBe(true);
  });

  it('accepts valid month/weekday/day-period combinations in step 3', () => {
    (component as any).bookingModel.set({
      ...(component as any).bookingModel(),
      availabilityMonths: [1],
      availabilityWeekdays: [2],
      availabilityDayPeriods: ['morning']
    });

    expect((component as any).hasStepErrors(3)).toBe(false);
  });

  it('submits a payload containing only the retained fields', async () => {
    const bookingService = TestBed.inject(BookingService);
    const submitSpy = vi.spyOn(bookingService, 'submit').mockResolvedValue();

    fillValidForm(component);

    await (component as any).onSubmit(createSubmitEvent());

    expect(submitSpy).toHaveBeenCalledWith({
      name: 'Jane Doe',
      email: 'jane@example.com',
      placement: 'Antebraço interno',
      approximateSize: '7-10',
      referenceImages: [expect.objectContaining({ name: 'ref-1.jpg' })],
      likedWorkReason: '',
      placementPhoto: [expect.objectContaining({ name: 'placement-1.jpg' })],
      availabilityYear: expect.any(Number),
      availabilityMonths: [1],
      availabilityWeekdays: [2, 5],
      availabilityDayPeriods: ['morning']
    });
  });

  it('does not submit and jumps to the first invalid step when the form is invalid', async () => {
    const bookingService = TestBed.inject(BookingService);
    const submitSpy = vi.spyOn(bookingService, 'submit').mockResolvedValue();

    // Leave step 1 fields empty; attempting to submit directly should be rejected.
    await (component as any).onSubmit(createSubmitEvent());

    expect(submitSpy).not.toHaveBeenCalled();
    expect((component as any).currentStep()).toBe(1);
    expect((component as any).submitted()).toBe(false);
  });

  it('sets submitting to true while the request is pending and false afterwards', async () => {
    const bookingService = TestBed.inject(BookingService);
    let resolveSubmit!: () => void;
    const pending = new Promise<void>((resolve) => (resolveSubmit = resolve));
    vi.spyOn(bookingService, 'submit').mockReturnValue(pending);

    fillValidForm(component);

    const submitPromise = (component as any).onSubmit(createSubmitEvent());
    expect((component as any).submitting()).toBe(true);

    resolveSubmit();
    await submitPromise;

    expect((component as any).submitting()).toBe(false);
  });

  it('shows the success toast after a successful submit', async () => {
    const bookingService = TestBed.inject(BookingService);
    vi.spyOn(bookingService, 'submit').mockResolvedValue();

    fillValidForm(component);
    await (component as any).onSubmit(createSubmitEvent());
    fixture.detectChanges();

    expect((component as any).submitted()).toBe(true);
    expect((component as any).submitError()).toBeNull();

    expect(fixture.nativeElement.querySelector('.submission-status')).not.toBeNull();

    const card: HTMLElement = fixture.nativeElement.querySelector('.submission-status__card');
    expect(card).not.toBeNull();
    expect(card.classList.contains('submission-status__card--success')).toBe(true);
  });

  it('sets a submit error and shows the error toast on an HTTP error', async () => {
    const bookingService = TestBed.inject(BookingService);
    vi.spyOn(bookingService, 'submit').mockRejectedValue(new Error('network error'));

    fillValidForm(component);
    await (component as any).onSubmit(createSubmitEvent());
    fixture.detectChanges();

    expect((component as any).submitted()).toBe(false);
    expect((component as any).submitError()).toBe('apiErrors.generic');

    expect(fixture.nativeElement.querySelector('.submission-status')).not.toBeNull();

    const card: HTMLElement = fixture.nativeElement.querySelector('.submission-status__card');
    expect(card).not.toBeNull();
    expect(card.classList.contains('submission-status__card--error')).toBe(true);
  });

  it('dismissing the submission status toast resets the submitted/submitError state', async () => {
    const bookingService = TestBed.inject(BookingService);
    vi.spyOn(bookingService, 'submit').mockResolvedValue();

    fillValidForm(component);
    await (component as any).onSubmit(createSubmitEvent());
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.submission-status')).not.toBeNull();

    (component as any).onSubmissionStatusDismissed();
    fixture.detectChanges();

    expect((component as any).submitted()).toBe(false);
    expect((component as any).submitError()).toBeNull();
    expect(fixture.nativeElement.querySelector('.submission-status')).toBeNull();
  });

  it('ignores a second submit attempt while the first one is still pending (double submit guard)', async () => {
    const bookingService = TestBed.inject(BookingService);
    let resolveSubmit!: () => void;
    const pending = new Promise<void>((resolve) => (resolveSubmit = resolve));
    const submitSpy = vi.spyOn(bookingService, 'submit').mockReturnValue(pending);

    fillValidForm(component);

    const firstSubmit = (component as any).onSubmit(createSubmitEvent());
    const secondSubmit = (component as any).onSubmit(createSubmitEvent());

    resolveSubmit();
    await Promise.all([firstSubmit, secondSubmit]);

    expect(submitSpy).toHaveBeenCalledTimes(1);
  });
});
