import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ApiSuccessResponse,
  FlashRequestPayload,
  FlashRequestResponse
} from '../../api/openapi.types';

@Injectable({
  providedIn: 'root'
})
export class FlashRequestService {
  private readonly http = inject(HttpClient);

  async request(flashId: string, payload: FlashRequestPayload): Promise<void> {
    await firstValueFrom(
      this.http.post<ApiSuccessResponse<FlashRequestResponse>>(
        `${environment.apiUrl}/flashes/${encodeURIComponent(flashId)}/request`,
        payload
      )
    );
  }
}
