import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccessResponse, Flash } from '../../api/openapi.types';
import { MOCK_FLASHES } from './flash-catalog.mocks';
import { LoggerService } from '../logger/logger.service';
import { mediaImageUrl } from './media-image-url';

@Injectable({
  providedIn: 'root'
})
export class FlashCatalogService {
  private readonly http = inject(HttpClient);
  private readonly logger = inject(LoggerService);

  async list(subCategory?: string): Promise<Flash[]> {
    if (environment.enableMockData) {
      if (!subCategory) {
        return [...MOCK_FLASHES];
      }

      const lowerSubCategory = subCategory.toLowerCase();
      return MOCK_FLASHES.filter(
        (item) =>
          item.name.toLowerCase().includes(lowerSubCategory) ||
          item.description?.toLowerCase().includes(lowerSubCategory)
      );
    }

    try {
      const query = subCategory ? `?subCategory=${encodeURIComponent(subCategory)}` : '';
      const response = await firstValueFrom(
        this.http.get<ApiSuccessResponse<Flash[]>>(`${environment.apiUrl}/flashes${query}`)
      );
      return (response?.data ?? []).map((flash) => {
        const { imageUrls } = flash;
        if (
          !Array.isArray(imageUrls) ||
          imageUrls.length === 0 ||
          imageUrls.some((image) => typeof image !== 'string' || !image.trim())
        ) {
          throw new Error(`Invalid image URLs for flash ${flash.id}.`);
        }
        return {
          id: flash.id,
          name: flash.name,
          description: flash.description,
          imageUrls: imageUrls.map((image) => mediaImageUrl(image, environment.apiUrl)),
          size: flash.size,
          price: flash.price,
          status: flash.status
        };
      });
    } catch (error) {
      this.logger.error('Failed to load flash designs from backend.', error);
      return [];
    }
  }

  async listSubCategories(): Promise<string[]> {
    if (environment.enableMockData) {
      return ['Botanica', 'Criaturas', 'borboletas', 'Oceano'];
    }

    try {
      const response = await firstValueFrom(
        this.http.get<ApiSuccessResponse<string[]>>(`${environment.apiUrl}/flashes/sub-categories`)
      );
      return (response?.data ?? [])
        .map((subCategory) => subCategory.trim())
        .filter((subCategory) => subCategory.length > 0);
    } catch (error) {
      this.logger.error('Failed to load flash subcategories from backend.', error);
      return [];
    }
  }
}
