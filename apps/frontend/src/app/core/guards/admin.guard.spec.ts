import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot
} from '@angular/router';
import { vi } from 'vitest';
import { AdminBoard } from '../../screens/admin-board/admin-board';
import { NotFoundComponent } from '../../screens/not-found/not-found.component';
import { AuthService } from '../services/auth/auth.service';
import { adminGuard } from './admin.guard';

describe('admin board route', () => {
  const user = signal<{ role: 'admin' | 'client' } | null>(null);

  beforeEach(() => {
    user.set(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user, isAuthenticated: () => user() !== null } }
      ]
    });
  });

  it('maps only the new board URL to the protected board component', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined
    }));
    const { appRoutes } = await import('../../app.routes');
    const route = appRoutes.find((item) => item.path === 'admin/board');
    expect(route?.component).toBe(AdminBoard);
    expect(route?.canActivate).toContain(adminGuard);
    expect(appRoutes.find((item) => item.path === 'admin/dashboard')).toBeUndefined();
    expect(appRoutes.find((item) => item.path === 'account')).toBeUndefined();
    expect(appRoutes.find((item) => item.path === '**')?.component).toBe(NotFoundComponent);
    vi.unstubAllGlobals();
  });

  it('allows admins and sends other users to login with a return URL', () => {
    const run = () =>
      TestBed.runInInjectionContext(() =>
        adminGuard({} as ActivatedRouteSnapshot, { url: '/admin/board' } as RouterStateSnapshot)
      );
    const router = TestBed.inject(Router);
    expect(router.serializeUrl(run() as ReturnType<Router['createUrlTree']>)).toBe(
      '/login?returnTo=%2Fadmin%2Fboard'
    );
    user.set({ role: 'client' });
    expect(router.serializeUrl(run() as ReturnType<Router['createUrlTree']>)).toBe(
      '/login?returnTo=%2Fadmin%2Fboard'
    );
    user.set({ role: 'admin' });
    expect(run()).toBe(true);
  });
});
