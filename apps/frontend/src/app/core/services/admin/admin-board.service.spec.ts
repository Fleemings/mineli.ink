import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AdminBoardService } from './admin-board.service';

describe('AdminBoardService', () => {
  let service: AdminBoardService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/admin/board`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(AdminBoardService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads existing subcategories', async () => {
    const list = service.listSubCategories();
    const get = http.expectOne(`${base}/sub-categories`);
    expect(get.request.method).toBe('GET');
    get.flush({ success: true, data: ['Nature'] });
    await expect(list).resolves.toEqual(['Nature']);
  });

  it('sends subcategory names when creating and editing products', async () => {
    const product = {
      name: 'Flash',
      imageUrls: ['flash/a.jpg'],
      size: '7cm',
      price: 100,
      status: 'available' as const,
      categoryId: 'c-1',
      subCategoryNames: ['Nature']
    };
    const created = service.createProduct(product);
    const post = http.expectOne(`${base}/products`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(product);
    post.flush({ success: true, data: { saved: true } });
    await created;

    const updated = service.updateProduct('id/1', product);
    const patch = http.expectOne(`${base}/products/id%2F1`);
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual(product);
    patch.flush({ success: true, data: { saved: true } });
    await updated;
  });
});
