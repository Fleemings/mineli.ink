import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccessResponse, Flash } from '../../api/openapi.types';
import { MOCK_FLASHES } from './flash-catalog.mocks';
import { LoggerService } from '../logger/logger.service';

type FlashTheme = 'Botanica' | 'Criaturas' | 'borboletas' | 'Oceano';
@Injectable({
  providedIn: 'root'
})
export class FlashCatalogService {
  private readonly http = inject(HttpClient);
  private readonly logger = inject(LoggerService);
  private readonly mediaBaseUrl = this.resolveMediaBaseUrl(environment.apiUrl);

  async list(theme?: FlashTheme): Promise<Flash[]> {
    if (environment.enableMockData) {
      if (!theme) {
        return [...MOCK_FLASHES];
      }

      const lowerTheme = theme.toLowerCase();
      return MOCK_FLASHES.filter(
        (item) =>
          item.name.toLowerCase().includes(lowerTheme) ||
          item.description?.toLowerCase().includes(lowerTheme)
      );
    }

    try {
      const query = theme ? `?theme=${encodeURIComponent(theme)}` : '';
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
          imageUrls: imageUrls.map((image) => this.toBrowserSafeImageUrl(image)),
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

  private toBrowserSafeImageUrl(image: string): string {
    const key = this.normalizeImageKey(image);
    return `${this.mediaBaseUrl}/${key
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/')}`;
  }

  private normalizeImageKey(image: string): string {
    const value = image.trim();
    if (!value) {
      throw new Error('Empty image key.');
    }

    if (value.startsWith('flashes/')) {
      return value;
    }

    if (value.startsWith('/api/media/')) {
      return value.slice('/api/media/'.length);
    }

    throw new Error(`Invalid image key "${value}". Expected flashes/<filename>.`);
  }

  private resolveMediaBaseUrl(apiUrl: string): string {
    try {
      const parsed = new URL(apiUrl);
      return `${parsed.origin}/api/media`;
    } catch {
      return '/api/media';
    }
  }
}
