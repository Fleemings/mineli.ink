import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { Flashes } from './flashes';
import { FlashRequestService } from '../../core/services/flash/flash-request.service';
import { environment } from '../../../environments/environment';
import { Flash } from './flashes.model';
import { I18nService } from '../../core/services/i18n/i18n.service';

const CATALOG: Flash[] = [
  {
    id: 'flash-1',
    name: 'Borboleta',
    imageUrls: ['flashes/img1.jpg'],
    size: '6cm',
    price: 250,
    status: 'available'
  },
  {
    id: 'flash-2',
    name: 'Lua',
    imageUrls: ['flashes/img2.jpg'],
    size: '8cm',
    price: 300,
    status: 'reserved'
  }
];

const OCEANO_CATALOG: Flash[] = [
  {
    id: 'flash-oceano',
    name: 'Oceano I',
    imageUrls: ['flashes/oceano.jpg'],
    size: '9cm',
    price: 180,
    status: 'available'
  }
];
const SUB_CATEGORIES = ['Botanica', 'Oceano'];
const LARGE_CATALOG: Flash[] = Array.from({ length: 26 }, (_, index) => ({
  ...CATALOG[0],
  id: `flash-${index + 1}`,
  name: `Flash ${index + 1}`
}));

const REQUEST_PAYLOAD = {
  name: 'Jane Doe',
  email: 'jane@example.com',
  phoneNumber: '+55 11 99999-0000',
  availabilityYear: 2026,
  availabilityMonths: [1],
  availabilityWeekdays: [2],
  availabilityDayPeriods: ['morning']
};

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
    const subCategoriesReq = httpMock.expectOne(`${environment.apiUrl}/flashes/sub-categories`);
    subCategoriesReq.flush({ success: true, data: SUB_CATEGORIES });
    const req = httpMock.expectOne(`${environment.apiUrl}/flashes`);
    req.flush({ success: true, data: CATALOG });
    await fixture.whenStable();
    await Promise.resolve();
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function resizeViewport(width: number): void {
    vi.stubGlobal('innerWidth', width);
    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges();
  }

  async function loadLargeCatalog(): Promise<void> {
    const allButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.flashes__current-filter'
    );
    allButton.click();
    httpMock.expectOne(`${environment.apiUrl}/flashes`).flush({
      success: true,
      data: LARGE_CATALOG
    });
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function flashCount(): number {
    return fixture.nativeElement.querySelectorAll('app-flash-card').length;
  }

  function paginationButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('.flashes__load-more');
  }

  it('should create and render the catalog', () => {
    expect(component).toBeTruthy();
    const cards = fixture.nativeElement.querySelectorAll('app-flash-card');
    expect(cards).toHaveLength(2);
  });

  it.each([
    [375, 4],
    [768, 4],
    [769, 4],
    [820, 4],
    [821, 6],
    [992, 6],
    [993, 8],
    [1200, 8],
    [1201, 10]
  ])('shows the default number of cards for a %ipx viewport', async (width, expected) => {
    resizeViewport(width);
    await loadLargeCatalog();
    expect(flashCount()).toBe(expected);
    if (width > 768) {
      const grid: HTMLElement = fixture.nativeElement.querySelector('.flashes__grid');
      expect(grid.style.getPropertyValue('--flashes-grid-columns')).toBe(String(expected / 2));
    }
    expect(paginationButton().textContent?.trim()).toBe(
      TestBed.inject(I18nService).translate('flashes.loadMore')
    );
  });

  it('shows less only after all cards are visible and restores the current default', async () => {
    resizeViewport(1400);
    await loadLargeCatalog();
    const i18n = TestBed.inject(I18nService);
    expect(flashCount()).toBe(10);

    const button = paginationButton();
    button.click();
    fixture.detectChanges();
    expect(flashCount()).toBe(20);
    expect(button.textContent?.trim()).toBe(i18n.translate('flashes.loadMore'));

    button.click();
    fixture.detectChanges();
    expect(flashCount()).toBe(26);
    expect(button.textContent?.trim()).toBe(i18n.translate('flashes.loadLess'));

    button.click();
    fixture.detectChanges();
    expect(flashCount()).toBe(10);
    expect(button.textContent?.trim()).toBe(i18n.translate('flashes.loadMore'));
  });

  it('updates the default on resize and resets the expanded state when the filter changes', async () => {
    resizeViewport(1400);
    await loadLargeCatalog();
    paginationButton().click();
    paginationButton().click();
    fixture.detectChanges();
    expect(flashCount()).toBe(26);

    resizeViewport(375);
    expect(flashCount()).toBe(12);
    paginationButton().click();
    paginationButton().click();
    paginationButton().click();
    paginationButton().click();
    fixture.detectChanges();
    expect(flashCount()).toBe(26);
    paginationButton().click();
    fixture.detectChanges();
    expect(flashCount()).toBe(4);

    paginationButton().click();
    fixture.detectChanges();
    const oceanoButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.design-sub-category-selector__sub-category:has(.design-sub-category-selector__icon--oceano)'
    );
    oceanoButton.click();
    httpMock.expectOne(`${environment.apiUrl}/flashes?subCategory=Oceano`).flush({
      success: true,
      data: LARGE_CATALOG
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(flashCount()).toBe(4);
  });

  it('hides pagination when all products fit in the initial view', () => {
    expect(fixture.nativeElement.querySelector('.flashes__load-more')).toBeNull();
  });

  it('shows the mobile back-to-top arrow at the second card and hides it above or on desktop', async () => {
    const secondCard: HTMLElement = fixture.nativeElement.querySelector(
      'app-flash-card:nth-child(2)'
    );
    vi.spyOn(secondCard, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 300, 100, 100));
    vi.stubGlobal('scrollY', 0);
    resizeViewport(375);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    fixture.detectChanges();

    const arrow: HTMLButtonElement = fixture.nativeElement.querySelector('.flashes__back-to-top');
    expect(arrow.classList.contains('flashes__back-to-top--visible')).toBe(false);

    vi.stubGlobal('scrollY', 300);
    window.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(arrow.classList.contains('flashes__back-to-top--visible')).toBe(true);

    vi.stubGlobal('scrollY', 299);
    window.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(arrow.classList.contains('flashes__back-to-top--visible')).toBe(false);

    vi.stubGlobal('scrollY', 500);
    resizeViewport(1400);
    expect(arrow.classList.contains('flashes__back-to-top--visible')).toBe(false);
  });

  it('keeps the mobile back-to-top arrow hidden when there is no second card', async () => {
    resizeViewport(375);
    const oceanoButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.design-sub-category-selector__sub-category:has(.design-sub-category-selector__icon--oceano)'
    );
    oceanoButton.click();
    httpMock.expectOne(`${environment.apiUrl}/flashes?subCategory=Oceano`).flush({
      success: true,
      data: OCEANO_CATALOG
    });
    await fixture.whenStable();
    fixture.detectChanges();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

    vi.stubGlobal('scrollY', 500);
    window.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.flashes__back-to-top--visible')).toBeNull();
  });

  it('reloads catalog with selected subCategory filter and replaces displayed cards', async () => {
    (component as any).onSubCategorySelected('Oceano');
    const req = httpMock.expectOne(`${environment.apiUrl}/flashes?subCategory=Oceano`);
    req.flush({
      success: true,
      data: OCEANO_CATALOG
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('app-flash-card');
    expect(cards).toHaveLength(1);
    expect((component as any).selectedSubCategory()).toBe('Oceano');
  });

  it('loads subCategory options dynamically from backend', () => {
    expect((component as any).subCategoryOptions()).toEqual([
      { value: 'Botanica', label: 'Botanica' },
      { value: 'Criaturas', label: 'Criaturas' },
      { value: 'borboletas', label: 'borboletas' },
      { value: 'Oceano', label: 'Oceano' }
    ]);
  });

  it('reloads all flashes when clicking the all title selector', async () => {
    (component as any).onSubCategorySelected('Oceano');
    let request = httpMock.expectOne(`${environment.apiUrl}/flashes?subCategory=Oceano`);
    request.flush({
      success: true,
      data: OCEANO_CATALOG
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

    expect((component as any).selectedSubCategory()).toBeNull();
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

  it('opens request modal directly when a CTA is selected', () => {
    (component as any).onRequestSelected(CATALOG[0]);
    fixture.detectChanges();

    const requestDialog: HTMLDialogElement = fixture.nativeElement.querySelector(
      'app-flash-request-modal dialog'
    );
    expect(requestDialog.open).toBe(true);
  });

  it('tracks selected flash when opening request modal', () => {
    (component as any).onRequestSelected(CATALOG[0]);
    fixture.detectChanges();

    expect((component as any).requestFlashTarget()).toEqual(CATALOG[0]);
  });

  it('submits the request and resets modal state', async () => {
    const requestService = TestBed.inject(FlashRequestService);
    const requestSpy = vi.spyOn(requestService, 'request').mockResolvedValue();

    (component as any).onRequestSelected(CATALOG[0]);
    fixture.detectChanges();

    await (component as any).onRequestSubmitted(REQUEST_PAYLOAD);
    fixture.detectChanges();

    expect(requestSpy).toHaveBeenCalledWith('flash-1', REQUEST_PAYLOAD);
    expect((component as any).requestFlashTarget()).toBeNull();
    expect((component as any).submitError()).toBeNull();
  });

  it('sets a submit error and keeps the request modal open on an HTTP error', async () => {
    const requestService = TestBed.inject(FlashRequestService);
    vi.spyOn(requestService, 'request').mockRejectedValue(new Error('network error'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    (component as any).onRequestSelected(CATALOG[0]);
    fixture.detectChanges();

    await (component as any).onRequestSubmitted(REQUEST_PAYLOAD);
    fixture.detectChanges();

    expect((component as any).submitError()).toBe('apiErrors.generic');
    expect((component as any).requestFlashTarget()).toEqual(CATALOG[0]);
  });

  it('ignores a second submit attempt while the first one is still pending (double submit guard)', async () => {
    const requestService = TestBed.inject(FlashRequestService);
    let resolveRequest!: () => void;
    const pending = new Promise<void>((resolve) => (resolveRequest = resolve));
    const requestSpy = vi.spyOn(requestService, 'request').mockReturnValue(pending);

    (component as any).onRequestSelected(CATALOG[0]);
    fixture.detectChanges();

    const payload = { ...REQUEST_PAYLOAD };
    const first = (component as any).onRequestSubmitted(payload);
    const second = (component as any).onRequestSubmitted(payload);

    resolveRequest();
    await Promise.all([first, second]);

    expect(requestSpy).toHaveBeenCalledTimes(1);
  });
});
