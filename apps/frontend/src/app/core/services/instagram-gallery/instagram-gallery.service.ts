import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, resource } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccessResponse, InstagramGalleryPost } from '../../api/openapi.types';
import { LoggerService } from '../logger/logger.service';

@Injectable({
  providedIn: 'root'
})
export class InstagramGalleryService {
  private readonly http = inject(HttpClient);
  private readonly logger = inject(LoggerService);

  private readonly postsResource = resource<InstagramGalleryPost[], void>({
    loader: async () => {
      try {
        const response = await firstValueFrom(
          this.http.get<ApiSuccessResponse<InstagramGalleryPost[]>>(
            `${environment.apiUrl}/instagram-gallery`
          )
        );
        return response?.data ?? [];
      } catch (error) {
        this.logger.error('Failed to load instagram gallery posts.', error);
        return [];
      }
    }
  });

  readonly posts = computed(() => this.postsResource.value() ?? []);
  readonly isLoading = this.postsResource.isLoading;
}
