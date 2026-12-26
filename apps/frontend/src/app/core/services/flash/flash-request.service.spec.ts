import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../../environments/environment';
import { FlashRequestService } from './flash-request.service';
import { FlashRequestPayload } from '../../api/openapi.types';

describe('FlashRequestService', () => {
  let service: FlashRequestService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [FlashRequestService, provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(FlashRequestService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('submits a flash request to the encoded flash endpoint', async () => {
    const payload: FlashRequestPayload = {
      name: 'Jane',
      email: 'jane@example.com',
      phoneNumber: '+55 11 99999-0000',
      availabilityYear: 2027,
      availabilityMonths: [2, 3],
      availabilityWeekdays: [2, 5],
      availabilityDayPeriods: ['morning']
    };

    const requestPromise = service.request('flash/ç#1', payload);

    const req = httpMock.expectOne(
      `${environment.apiUrl}/flashes/${encodeURIComponent('flash/ç#1')}/request`
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ success: true, data: { submitted: true } });

    await expect(requestPromise).resolves.toBeUndefined();
  });
});
