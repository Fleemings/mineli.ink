import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { Flashes } from './flashes';
import { FlashRequestService } from '../../core/services/flash/flash-request.service';
import { environment } from '../../../environments/environment';
import { Flash } from './flashes.model';

const CATALOG: Flash[] = [
  {
    id: 'flash-1',
    name: 'Borboleta',
    imageUrl: '/img1.jpg',
    size: '6cm',
    price: 250,
    status: 'available'
  },
  { id: 'flash-2', name: 'Lua', imageUrl: '/img2.jpg', size: '8cm', price: 300, status: 'reserved' }
];

describe('Flashes', () => {
  let component: Flashes;
  let fixture: ComponentFixture<Flashes>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Flashes],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(Flashes);
    component = fixture.componentInstance;
    fixture.detectChanges();

    httpMock = TestBed.inject(HttpTestingController);
    const req = httpMock.expectOne(`${environment.apiUrl}/flashes`);
    req.flush({ success: true, data: CATALOG });
    await fixture.whenStable();
    await Promise.resolve();
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create and render the catalog', () => {
    expect(component).toBeTruthy();
    const cards = fixture.nativeElement.querySelectorAll('app-flash-card');
    expect(cards).toHaveLength(2);
  });

  it('reloads catalog with selected theme filter and replaces displayed cards', async () => {
    (component as any).onThemeSelected('Oceano');
    const req = httpMock.expectOne(`${environment.apiUrl}/flashes?theme=Oceano`);
    req.flush({
      success: true,
      data: [
        {
          id: 'flash-oceano',
          name: 'Oceano I',
          imageUrl: '/oceano.jpg',
          size: '9cm',
          price: 180,
          status: 'available'
        }
      ]
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('app-flash-card');
    expect(cards).toHaveLength(1);
    expect((component as any).selectedTheme()).toBe('Oceano');
  });

  it('reloads all flashes when clicking the all title selector', async () => {
    (component as any).onThemeSelected('Oceano');
    let request = httpMock.expectOne(`${environment.apiUrl}/flashes?theme=Oceano`);
    request.flush({
      success: true,
      data: [
        {
          id: 'flash-oceano',
          name: 'Oceano I',
          imageUrl: '/oceano.jpg',
          size: '9cm',
          price: 180,
          status: 'available'
        }
      ]
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const allButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.flashes__current-filter'
    );
    allButton.click();

    request = httpMock.expectOne(`${environment.apiUrl}/flashes`);
    request.flush({ success: true, data: CATALOG });

    await fixture.whenStable();
    fixture.detectChanges();

    expect((component as any).selectedTheme()).toBeNull();
    const cards = fixture.nativeElement.querySelectorAll('app-flash-card');
    expect(cards).toHaveLength(2);
  });

  it('opens the lightbox when a card image is selected', () => {
    (component as any).onImageSelected(CATALOG[0]);
    fixture.detectChanges();

    const dialog: HTMLDialogElement = fixture.nativeElement.querySelector(
      'app-flash-lightbox dialog'
    );
    expect(dialog.open).toBe(true);
  });

  it('does not open the lightbox on mobile when a card image is selected', () => {
    (component as any).isMobileViewport.set(true);
    (component as any).onImageSelected(CATALOG[0]);
    fixture.detectChanges();

    const dialog: HTMLDialogElement | null = fixture.nativeElement.querySelector(
      'app-flash-lightbox dialog'
    );
    expect(dialog).toBeNull();
  });

  it('closes the lightbox on closed event', () => {
    (component as any).onImageSelected(CATALOG[0]);
    fixture.detectChanges();
    (component as any).onLightboxClosed();
    fixture.detectChanges();

    const dialog: HTMLDialogElement | null = fixture.nativeElement.querySelector(
      'app-flash-lightbox dialog'
    );
    expect(dialog).toBeNull();
  });

  it('opens the request modal when a CTA is selected', () => {
    (component as any).onRequestSelected(CATALOG[0]);
    fixture.detectChanges();

    const dialog: HTMLDialogElement = fixture.nativeElement.querySelector(
      'app-flash-request-modal dialog'
    );
    expect(dialog.open).toBe(true);
  });

  it('submits the request, shows the success modal and resets state', async () => {
    const requestService = TestBed.inject(FlashRequestService);
    const requestSpy = vi.spyOn(requestService, 'request').mockResolvedValue();

    (component as any).onRequestSelected(CATALOG[0]);
    fixture.detectChanges();

    await (component as any).onRequestSubmitted({
      name: 'Jane Doe',
      email: 'jane@example.com',
      phoneNumber: '+55 11 99999-0000',
      availabilityYear: 2026,
      availabilityMonths: [1],
      availabilityWeekdays: [2],
      availabilityDayPeriods: ['morning']
    });
    fixture.detectChanges();

    expect(requestSpy).toHaveBeenCalledWith('flash-1', {
      name: 'Jane Doe',
      email: 'jane@example.com',
      phoneNumber: '+55 11 99999-0000',
      availabilityYear: 2026,
      availabilityMonths: [1],
      availabilityWeekdays: [2],
      availabilityDayPeriods: ['morning']
    });
    expect((component as any).requestFlashTarget()).toBeNull();

    expect((component as any).requestSucceeded()).toBe(true);
  });

  it('sets a submit error and keeps the request modal open on an HTTP error', async () => {
    const requestService = TestBed.inject(FlashRequestService);
    vi.spyOn(requestService, 'request').mockRejectedValue(new Error('network error'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    (component as any).onRequestSelected(CATALOG[0]);
    fixture.detectChanges();

    await (component as any).onRequestSubmitted({
      name: 'Jane Doe',
      email: 'jane@example.com',
      phoneNumber: '+55 11 99999-0000',
      availabilityYear: 2026,
      availabilityMonths: [1],
      availabilityWeekdays: [2],
      availabilityDayPeriods: ['morning']
    });
    fixture.detectChanges();

    expect((component as any).submitError()).toBe('flashes.requestModal.errors.submitFailed');
    expect((component as any).requestFlashTarget()).toEqual(CATALOG[0]);

    expect((component as any).requestSucceeded()).toBe(false);
  });

  it('ignores a second submit attempt while the first one is still pending (double submit guard)', async () => {
    const requestService = TestBed.inject(FlashRequestService);
    let resolveRequest!: () => void;
    const pending = new Promise<void>((resolve) => (resolveRequest = resolve));
    const requestSpy = vi.spyOn(requestService, 'request').mockReturnValue(pending);

    (component as any).onRequestSelected(CATALOG[0]);
    fixture.detectChanges();

    const payload = {
      name: 'Jane Doe',
      email: 'jane@example.com',
      phoneNumber: '+55 11 99999-0000',
      availabilityYear: 2026,
      availabilityMonths: [1],
      availabilityWeekdays: [2],
      availabilityDayPeriods: ['morning']
    };
    const first = (component as any).onRequestSubmitted(payload);
    const second = (component as any).onRequestSubmitted(payload);

    resolveRequest();
    await Promise.all([first, second]);

    expect(requestSpy).toHaveBeenCalledTimes(1);
  });
});
