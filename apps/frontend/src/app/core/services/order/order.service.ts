import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { ApiSuccessResponse, UpsertOrderRequest, UserOrder } from '../../api/openapi.types';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private readonly http = inject(HttpClient);

  async listMine(): Promise<UserOrder[]> {
    const response = await firstValueFrom(
      this.http.get<ApiSuccessResponse<UserOrder[]>>(`${environment.apiUrl}/orders`)
    );
    return response.data;
  }

  async save(payload: UpsertOrderRequest): Promise<void> {
    await firstValueFrom(
      this.http.post<ApiSuccessResponse<{ saved: true }>>(`${environment.apiUrl}/orders`, payload)
    );
  }
}
