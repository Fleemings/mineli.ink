import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { environment } from '../../../../environments/environment';
import { authInterceptor } from '../../interceptors/auth.interceptor';
import { LoggerService } from '../logger/logger.service';
import { vi } from 'vitest';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting()
      ]
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('keeps the user in memory after login without storing credentials', async () => {
    const promise = service.login({ email: 'a@a.com', password: '12345678' });

    const req = http.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.withCredentials).toBe(true);
    req.flush({
      success: true,
      data: {
        user: {
          id: 'u1',
          name: 'Jane',
          email: 'a@a.com',
          role: 'client',
          phoneNumber: '+5511999999999'
        }
      }
    });

    await promise;
    expect(service.isAuthenticated()).toBe(true);
    expect(service.user()?.name).toBe('Jane');
    expect(localStorage.getItem('mineli.auth.user')).toBeNull();
    expect(localStorage.getItem('mineli.auth.token')).toBeNull();
  });

  it('stores auth payload after register', async () => {
    const promise = service.register({ name: 'Jane', email: 'a@a.com', password: '12345678' });

    const req = http.expectOne(`${environment.apiUrl}/auth/register`);
    req.flush({
      success: true,
      data: {
        user: { id: 'u2', name: 'Jane', email: 'a@a.com', role: 'client' }
      }
    });

    await promise;
    expect(service.isAuthenticated()).toBe(true);
    expect(service.user()?.id).toBe('u2');
  });

  it('calls forgot-password endpoint and returns API message', async () => {
    const promise = service.forgotPassword({ email: 'a@a.com' });
    const req = http.expectOne(`${environment.apiUrl}/auth/forgot-password`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'a@a.com' });
    req.flush({
      success: true,
      data: { message: 'If this email exists, a reset link has been sent.' }
    });

    await expect(promise).resolves.toEqual({
      message: 'If this email exists, a reset link has been sent.'
    });
  });

  it('stores auth payload after reset password', async () => {
    const promise = service.resetPassword({ token: 'reset-token', password: '12345678' });
    const req = http.expectOne(`${environment.apiUrl}/auth/reset-password`);
    expect(req.request.method).toBe('POST');
    req.flush({
      success: true,
      data: {
        user: { id: 'u3', name: 'Jane', email: 'a@a.com', role: 'client' }
      }
    });

    await promise;
    expect(service.user()?.id).toBe('u3');
    expect(service.isAuthenticated()).toBe(true);
  });

  it('clears state after the server clears the session cookie', async () => {
    const login = service.login({ email: 'a@a.com', password: 'password' });
    http.expectOne(`${environment.apiUrl}/auth/login`).flush({
      success: true,
      data: { user: { id: 'u1', name: 'Jane', email: 'a@a.com', role: 'client' } }
    });
    await login;
    const logout = service.logout();
    const req = http.expectOne(`${environment.apiUrl}/auth/logout`);
    expect(req.request.withCredentials).toBe(true);
    req.flush({ success: true, data: { loggedOut: true } });
    await logout;
    expect(service.isAuthenticated()).toBe(false);
    expect(service.user()).toBeNull();
  });

  it('keeps the session when logout fails', async () => {
    const login = service.login({ email: 'a@a.com', password: 'password' });
    http.expectOne(`${environment.apiUrl}/auth/login`).flush({
      success: true,
      data: { user: { id: 'u1', name: 'Jane', email: 'a@a.com', role: 'client' } }
    });
    await login;

    const logout = service.logout();
    const rejection = expect(logout).rejects.toBeTruthy();
    http
      .expectOne(`${environment.apiUrl}/auth/logout`)
      .flush({ success: false }, { status: 503, statusText: 'Unavailable' });
    await rejection;
    expect(service.isAuthenticated()).toBe(true);
  });

  it('loads the public Google client ID from the API', async () => {
    const promise = service.getGoogleConfig();
    const req = http.expectOne(`${environment.apiUrl}/auth/google/config`);
    expect(req.request.method).toBe('GET');
    req.flush({ success: true, data: { clientId: 'public-client-id' } });
    await expect(promise).resolves.toEqual({ clientId: 'public-client-id' });
  });

  it('rejects a missing Google client ID', async () => {
    const promise = service.getGoogleConfig();
    http.expectOne(`${environment.apiUrl}/auth/google/config`).flush({
      success: true,
      data: { clientId: '' }
    });
    await expect(promise).rejects.toThrow('Google client ID is missing');
  });

  it('restores the user from the server without using local storage', async () => {
    const promise = service.loadCurrentUser();
    const req = http.expectOne(`${environment.apiUrl}/auth/user`);
    expect(req.request.withCredentials).toBe(true);
    req.flush({
      success: true,
      data: {
        id: 'u1',
        name: 'Jane',
        email: 'jane@example.com',
        role: 'client',
        phoneNumber: '+5511999999999'
      }
    });

    await expect(promise).resolves.toEqual({
      id: 'u1',
      name: 'Jane',
      email: 'jane@example.com',
      role: 'client',
      phoneNumber: '+5511999999999'
    });
    expect(service.user()?.name).toBe('Jane');
    expect(localStorage.getItem('mineli.auth.user')).toBeNull();
  });

  it('logs out when loadCurrentUser fails', async () => {
    const loginPromise = service.login({ email: 'old@example.com', password: '12345678' });
    http.expectOne(`${environment.apiUrl}/auth/login`).flush({
      success: true,
      data: {
        user: { id: 'u0', name: 'Old', email: 'old@example.com', role: 'client' }
      }
    });
    await loginPromise;

    const promise = service.loadCurrentUser();
    const req = http.expectOne(`${environment.apiUrl}/auth/user`);
    req.flush(
      { success: false, error: 'Token is invalid or expired' },
      { status: 401, statusText: 'Unauthorized' }
    );

    await expect(promise).resolves.toBeNull();
    expect(service.user()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('treats a missing session at startup as a guest without logging an error', async () => {
    const logger = vi.spyOn(TestBed.inject(LoggerService), 'error');
    const promise = service.loadCurrentUser();
    http
      .expectOne(`${environment.apiUrl}/auth/user`)
      .flush(
        { success: false, code: 'TOKEN_NOT_PROVIDED', message: 'Token not provided' },
        { status: 401, statusText: 'Unauthorized' }
      );

    await expect(promise).resolves.toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(logger).not.toHaveBeenCalled();
    logger.mockRestore();
  });
});
