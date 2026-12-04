import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, resource } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccessResponse, Flash } from '../../api/openapi.types';
import { MOCK_FLASHES } from './flash-catalog.mocks';
import { LoggerService } from '../logger/logger.service';

@Injectable({
  providedIn: 'root'
})
export class FlashCatalogService {
  private readonly http = inject(HttpClient);
  private readonly logger = inject(LoggerService);

  private readonly flashesResource = resource<Flash[], void>({
    loader: async () => {
      if (environment.enableMockData) {
        return [...MOCK_FLASHES];
      }

      try {
        const response = await firstValueFrom(
          this.http.get<ApiSuccessResponse<Flash[]>>(`${environment.apiUrl}/flashes`)
        );
        return response?.data ?? [];
      } catch (error) {
        this.logger.error('Failed to load flash designs from backend.', error);
        return [];
      }
    }
  });

  readonly flashes = computed(() => this.flashesResource.value() ?? []);
  readonly isLoading = this.flashesResource.isLoading;
}
