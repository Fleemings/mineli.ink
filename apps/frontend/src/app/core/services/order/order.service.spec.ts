import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../../environments/environment';
import { OrderService } from './order.service';

describe('OrderService', () => {
  let service: OrderService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [OrderService, provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(OrderService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('lists current user orders', async () => {
    const promise = service.listMine();
    const req = http.expectOne(`${environment.apiUrl}/orders`);
    req.flush({
      success: true,
      data: [
        {
          id: 'o1',
          productId: 'p1',
          productName: 'Flash 1',
          productStatus: 'available',
          intent: 'requested',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z'
        }
      ]
    });

    await expect(promise).resolves.toHaveLength(1);
  });

  it('saves a product intent for the current user', async () => {
    const promise = service.save({
      productId: 'p1',
      intent: 'requested'
    });
    const req = http.expectOne(`${environment.apiUrl}/orders`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      productId: 'p1',
      intent: 'requested'
    });
    req.flush({ success: true, data: { saved: true } });

    await expect(promise).resolves.toBeUndefined();
  });
});
