import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import { LoggerService } from '../logger/logger.service';
import { FlashCatalogService } from './flash-catalog.service';
import { MOCK_FLASHES } from './flash-catalog.mocks';

const FLASH = { id: 'flash-1', name: 'Flash', size: '6cm', price: 100, status: 'available' };

describe('FlashCatalogService', () => {
  let service: FlashCatalogService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(FlashCatalogService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('maps all image URLs in their original order', async () => {
    const result = service.list('Oceano');
    http.expectOne(`${environment.apiUrl}/flashes?theme=Oceano`).flush({
      success: true,
      data: [{ ...FLASH, imageUrls: ['flashes/front.jpg', 'flashes/detail.jpg'] }]
    });
    await expect(result).resolves.toEqual([
      {
        ...FLASH,
        imageUrls: [
          'http://localhost:3000/api/media/flashes/front.jpg',
          'http://localhost:3000/api/media/flashes/detail.jpg'
        ]
      }
    ]);
  });

  it('maps a single image without requiring a scalar image field', async () => {
    const result = service.list();
    http.expectOne(`${environment.apiUrl}/flashes`).flush({
      success: true,
      data: [{ ...FLASH, imageUrls: ['flashes/only.jpg'] }]
    });
    await expect(result).resolves.toEqual([
      { ...FLASH, imageUrls: ['http://localhost:3000/api/media/flashes/only.jpg'] }
    ]);
  });

  it('rejects absolute URLs and avoids bypassing the backend media proxy', async () => {
    const logger = vi
      .spyOn(TestBed.inject(LoggerService), 'error')
      .mockImplementation(() => undefined);
    const result = service.list();
    http.expectOne(`${environment.apiUrl}/flashes`).flush({
      success: true,
      data: [{ ...FLASH, imageUrls: ['https://cdn.example.com/flashes/a.jpg'] }]
    });
    await expect(result).resolves.toEqual([]);
    expect(logger).toHaveBeenCalledWith(
      'Failed to load flash designs from backend.',
      expect.any(Error)
    );
  });

  it('maps raw object keys to /api/media URLs', async () => {
    const result = service.list();
    http.expectOne(`${environment.apiUrl}/flashes`).flush({
      success: true,
      data: [{ ...FLASH, imageUrls: ['flashes/botanica 1.jpeg'] }]
    });
    await expect(result).resolves.toEqual([
      {
        ...FLASH,
        imageUrls: ['http://localhost:3000/api/media/flashes/botanica%201.jpeg']
      }
    ]);
  });

  it('accepts /api/media paths and normalizes to media proxy URLs', async () => {
    const result = service.list();
    http.expectOne(`${environment.apiUrl}/flashes`).flush({
      success: true,
      data: [{ ...FLASH, imageUrls: ['/api/media/flashes/botanica 1.jpeg'] }]
    });
    await expect(result).resolves.toEqual([
      {
        ...FLASH,
        imageUrls: ['http://localhost:3000/api/media/flashes/botanica%201.jpeg']
      }
    ]);
  });

  it.each(
    [[], [''], [null], null, undefined, '/invalid.jpg', ['gallery/image.jpg']].map((imageUrls) => ({
      imageUrls
    }))
  )(
    'reports invalid image data instead of rendering broken images: $imageUrls',
    async ({ imageUrls }) => {
      const logger = vi
        .spyOn(TestBed.inject(LoggerService), 'error')
        .mockImplementation(() => undefined);
      const result = service.list();
      http
        .expectOne(`${environment.apiUrl}/flashes`)
        .flush({ success: true, data: [{ ...FLASH, imageUrls }] });
      await expect(result).resolves.toEqual([]);
      expect(logger).toHaveBeenCalledWith(
        'Failed to load flash designs from backend.',
        expect.any(Error)
      );
    }
  );

  it('provides both single and multi-image fixtures in mocks', () => {
    expect(MOCK_FLASHES.some((flash) => flash.imageUrls.length > 1)).toBe(true);
    expect(MOCK_FLASHES.some((flash) => flash.imageUrls.length === 1)).toBe(true);
  });
});
