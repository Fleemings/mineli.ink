import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type {
  AdminCategory,
  AdminProduct,
  ApiSuccessResponse,
  UpsertAdminProductRequest
} from '../../api/openapi.types';

@Injectable({
  providedIn: 'root'
})
export class AdminBoardService {
  private readonly http = inject(HttpClient);

  async listProducts(): Promise<AdminProduct[]> {
    const response = await firstValueFrom(
      this.http.get<ApiSuccessResponse<AdminProduct[]>>(
        `${environment.apiUrl}/admin/board/products`
      )
    );
    return response.data;
  }

  async listCategories(): Promise<AdminCategory[]> {
    const response = await firstValueFrom(
      this.http.get<ApiSuccessResponse<AdminCategory[]>>(
        `${environment.apiUrl}/admin/board/categories`
      )
    );
    return response.data;
  }

  async listSubCategories(): Promise<string[]> {
    const response = await firstValueFrom(
      this.http.get<ApiSuccessResponse<string[]>>(
        `${environment.apiUrl}/admin/board/sub-categories`
      )
    );
    return response.data;
  }

  async createCategory(name: string): Promise<AdminCategory> {
    const response = await firstValueFrom(
      this.http.post<ApiSuccessResponse<AdminCategory>>(
        `${environment.apiUrl}/admin/board/categories`,
        { name }
      )
    );
    return response.data;
  }

  async createProduct(payload: UpsertAdminProductRequest): Promise<void> {
    await firstValueFrom(
      this.http.post<ApiSuccessResponse<{ saved: true }>>(
        `${environment.apiUrl}/admin/board/products`,
        payload
      )
    );
  }

  async updateProduct(productId: string, payload: UpsertAdminProductRequest): Promise<void> {
    await firstValueFrom(
      this.http.patch<ApiSuccessResponse<{ saved: true }>>(
        `${environment.apiUrl}/admin/board/products/${encodeURIComponent(productId)}`,
        payload
      )
    );
  }

  async deleteProduct(productId: string): Promise<void> {
    await firstValueFrom(
      this.http.delete<ApiSuccessResponse<{ deleted: true }>>(
        `${environment.apiUrl}/admin/board/products/${encodeURIComponent(productId)}`
      )
    );
  }

  async uploadImage(file: File, category: string): Promise<string> {
    const formData = new FormData();
    formData.set('file', file, file.name);
    formData.set('category', category);
    const response = await firstValueFrom(
      this.http.post<ApiSuccessResponse<{ key: string }>>(
        `${environment.apiUrl}/admin/board/upload-image`,
        formData
      )
    );
    return response.data.key;
  }
}
