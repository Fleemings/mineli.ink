import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { LoggerService } from '../logger/logger.service';
import type {
  ApiSuccessResponse,
  AuthPayload,
  AuthUser,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  GoogleLoginRequest,
  GoogleAuthConfig,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest
} from '../../api/openapi.types';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly logger = inject(LoggerService);

  private readonly userSignal = signal<AuthUser | null>(null);

  readonly user = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.userSignal() !== null);

  async register(payload: RegisterRequest): Promise<AuthPayload> {
    const response = await firstValueFrom(
      this.http.post<ApiSuccessResponse<AuthPayload>>(
        `${environment.apiUrl}/auth/register`,
        payload
      )
    );
    this.userSignal.set(response.data.user);
    return response.data;
  }

  async login(payload: LoginRequest): Promise<AuthPayload> {
    const response = await firstValueFrom(
      this.http.post<ApiSuccessResponse<AuthPayload>>(`${environment.apiUrl}/auth/login`, payload)
    );
    this.userSignal.set(response.data.user);
    return response.data;
  }

  async googleLogin(payload: GoogleLoginRequest): Promise<AuthPayload> {
    const response = await firstValueFrom(
      this.http.post<ApiSuccessResponse<AuthPayload>>(`${environment.apiUrl}/auth/google`, payload)
    );
    this.userSignal.set(response.data.user);
    return response.data;
  }

  async getGoogleConfig(): Promise<GoogleAuthConfig> {
    const response = await firstValueFrom(
      this.http.get<ApiSuccessResponse<GoogleAuthConfig>>(
        `${environment.apiUrl}/auth/google/config`
      )
    );
    if (!response.data?.clientId?.trim()) {
      throw new Error('Google client ID is missing from the authentication configuration');
    }
    return response.data;
  }

  async forgotPassword(payload: ForgotPasswordRequest): Promise<ForgotPasswordResponse> {
    const response = await firstValueFrom(
      this.http.post<ApiSuccessResponse<ForgotPasswordResponse>>(
        `${environment.apiUrl}/auth/forgot-password`,
        payload
      )
    );
    return response.data;
  }

  async resetPassword(payload: ResetPasswordRequest): Promise<AuthPayload> {
    const response = await firstValueFrom(
      this.http.post<ApiSuccessResponse<AuthPayload>>(
        `${environment.apiUrl}/auth/reset-password`,
        payload
      )
    );
    this.userSignal.set(response.data.user);
    return response.data;
  }

  async loadCurrentUser(): Promise<AuthUser | null> {
    try {
      const response = await firstValueFrom(
        this.http.get<ApiSuccessResponse<AuthUser>>(`${environment.apiUrl}/auth/user`)
      );
      this.userSignal.set(response.data);
      return response.data;
    } catch (error) {
      this.userSignal.set(null);
      if (!(error instanceof HttpErrorResponse && error.status === 401)) {
        this.logger.error('Failed to restore the user session.', error);
      }
      return null;
    }
  }

  async logout(): Promise<void> {
    await firstValueFrom(
      this.http.post<ApiSuccessResponse<{ loggedOut: true }>>(
        `${environment.apiUrl}/auth/logout`,
        {}
      )
    );
    this.userSignal.set(null);
  }
}
