import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SubmissionStatus } from './submission-status';

describe('SubmissionStatus', () => {
  let fixture: ComponentFixture<SubmissionStatus>;
  let component: SubmissionStatus;

  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({
      imports: [SubmissionStatus]
    }).compileComponents();

    fixture = TestBed.createComponent(SubmissionStatus);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('variant', 'success');
    fixture.componentRef.setInput('titleKey', 'test.title');
    fixture.componentRef.setInput('messageKey', 'test.message');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders nothing while closed', () => {
    fixture.componentRef.setInput('isOpen', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.submission-status')).toBeNull();
  });

  it('renders the toast with the success styling when open', () => {
    fixture.componentRef.setInput('isOpen', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.submission-status')).not.toBeNull();

    const card: HTMLElement = fixture.nativeElement.querySelector('.submission-status__card');
    expect(card).not.toBeNull();
    expect(card.classList.contains('submission-status__card--success')).toBe(true);
    expect(card.getAttribute('role')).toBe('status');
  });

  it('renders the error styling/role when the variant is error', () => {
    fixture.componentRef.setInput('variant', 'error');
    fixture.componentRef.setInput('isOpen', true);
    fixture.detectChanges();

    const card: HTMLElement = fixture.nativeElement.querySelector('.submission-status__card');
    expect(card.classList.contains('submission-status__card--error')).toBe(true);
    expect(card.getAttribute('role')).toBe('alert');
  });

  it('emits dismissed automatically after the auto-dismiss timeout elapses', () => {
    const dismissedSpy = vi.fn();
    component.dismissed.subscribe(dismissedSpy);

    fixture.componentRef.setInput('autoDismissMs', 8000);
    fixture.componentRef.setInput('isOpen', true);
    fixture.detectChanges();

    vi.advanceTimersByTime(7999);
    expect(dismissedSpy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(dismissedSpy).toHaveBeenCalledTimes(1);
  });

  it('emits dismissed as soon as the user clicks anywhere on the page', () => {
    const dismissedSpy = vi.fn();
    component.dismissed.subscribe(dismissedSpy);

    fixture.componentRef.setInput('isOpen', true);
    fixture.detectChanges();

    document.body.click();

    expect(dismissedSpy).toHaveBeenCalledTimes(1);
  });

  it('does not attach a click listener or timer while closed', () => {
    const dismissedSpy = vi.fn();
    component.dismissed.subscribe(dismissedSpy);

    fixture.componentRef.setInput('isOpen', false);
    fixture.detectChanges();

    document.body.click();
    vi.advanceTimersByTime(10000);

    expect(dismissedSpy).not.toHaveBeenCalled();
  });
});
