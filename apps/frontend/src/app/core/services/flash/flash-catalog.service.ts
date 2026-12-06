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

  async list(theme?: FlashTheme): Promise<Flash[]> {
    if (environment.enableMockData) {
      if (!theme) {
        return [...MOCK_FLASHES];
      }

      const lowerTheme = theme.toLowerCase();
      return MOCK_FLASHES.filter((item) =>
        item.name.toLowerCase().includes(lowerTheme) ||
        item.description?.toLowerCase().includes(lowerTheme)
      );
    }

    try {
      const query = theme ? `?theme=${encodeURIComponent(theme)}` : '';
      const response = await firstValueFrom(
        this.http.get<ApiSuccessResponse<Flash[]>>(`${environment.apiUrl}/flashes${query}`)
      );
      return response?.data ?? [];
    } catch (error) {
      this.logger.error('Failed to load flash designs from backend.', error);
      return [];
    }
  }

}
