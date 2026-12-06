import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../../environments/environment';
import { BookingService } from './booking.service';

describe('BookingService', () => {
  let service: BookingService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [BookingService, provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(BookingService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('sends booking payload as multipart/form-data with all expected fields/files', async () => {
    const referenceImages = [
      new File(['image-1'], 'reference-1.png', { type: 'image/png' }),
      new File(['image-2'], 'reference-2.jpg', { type: 'image/jpeg' })
    ];
    const placementPhoto = [new File(['placement'], 'placement.jpg', { type: 'image/jpeg' })];

    const submitPromise = service.submit({
      name: 'Milena',
      email: 'm@example.com',
      placement: 'arm',
      approximateSize: '4-6',
      likedWorkReason: 'flow and style',
      availabilityYear: 2027,
      availabilityMonths: [2, 4],
      availabilityWeekdays: [2, 3],
      availabilityDayPeriods: ['morning', 'afternoon'],
      referenceImages,
      placementPhoto
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/booking/submit`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body instanceof FormData).toBe(true);

    const formData = request.request.body as FormData;
    expect(formData.get('name')).toBe('Milena');
    expect(formData.get('email')).toBe('m@example.com');
    expect(formData.get('placement')).toBe('arm');
    expect(formData.get('approximateSize')).toBe('4-6');
    expect(formData.get('likedWorkReason')).toBe('flow and style');
    expect(formData.get('availabilityYear')).toBe('2027');
    expect(formData.getAll('availabilityMonths')).toEqual(['2', '4']);
    expect(formData.getAll('availabilityWeekdays')).toEqual(['2', '3']);
    expect(formData.getAll('availabilityDayPeriods')).toEqual(['morning', 'afternoon']);
    expect((formData.getAll('referenceImages') as File[]).map((file) => file.name)).toEqual([
      'reference-1.png',
      'reference-2.jpg'
    ]);
    expect((formData.get('placementPhoto') as File).name).toBe('placement.jpg');

    request.flush({ success: true, data: { submitted: true } });
    await expect(submitPromise).resolves.toBeUndefined();
  });

  it('does not append placementPhoto when no file was selected', async () => {
    const submitPromise = service.submit({
      name: 'Milena',
      email: 'm@example.com',
      placement: 'arm',
      approximateSize: 'unsure',
      likedWorkReason: 'line quality',
      availabilityYear: 2027,
      availabilityMonths: [1],
      availabilityWeekdays: [2],
      availabilityDayPeriods: ['afternoon'],
      referenceImages: [new File(['image'], 'reference.png', { type: 'image/png' })],
      placementPhoto: []
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/booking/submit`);
    const formData = request.request.body as FormData;
    expect(formData.get('placementPhoto')).toBeNull();

    request.flush({ success: true, data: { submitted: true } });
    await expect(submitPromise).resolves.toBeUndefined();
  });
});
