import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { LoginComponent } from './login.component';
import { AuthService } from '../../core/services/auth/auth.service';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let component: LoginComponent;
  let router: Router;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  const authMock = {
    login: vi.fn(),
    googleLogin: vi.fn()
  } as Partial<AuthService>;

  function createSubmitEvent(): Event {
    const event = new Event('submit', { cancelable: true });
    vi.spyOn(event, 'preventDefault');
    return event;
  }

  beforeEach(async () => {
    authMock.login = vi.fn();
    authMock.googleLogin = vi.fn();

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: authMock }]
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    vi.spyOn(router, 'parseUrl').mockReturnValue({ queryParams: {} } as never);
    navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
  });

  it('does not submit invalid form', async () => {
    await (component as any).onSubmit(createSubmitEvent());

    expect(authMock.login).not.toHaveBeenCalled();
  });

  it('submits valid login and navigates to home', async () => {
    (component as any).formModel.set({
      email: 'jane@example.com',
      password: 'password123'
    });
    (authMock.login as ReturnType<typeof vi.fn>).mockResolvedValue({
      user: { id: 'u1', name: 'Jane', email: 'jane@example.com', role: 'client' }
    });

    await (component as any).onSubmit(createSubmitEvent());

    expect(authMock.login).toHaveBeenCalledWith({
      email: 'jane@example.com',
      password: 'password123'
    });
    expect(navigateSpy).toHaveBeenCalledWith('/');
  });

  it('shows invalid credentials based on the code rather than the message', async () => {
    (component as any).formModel.set({
      email: 'jane@example.com',
      password: 'wrong-password'
    });
    (authMock.login as ReturnType<typeof vi.fn>).mockRejectedValue(
      new HttpErrorResponse({
        status: 401,
        error: { success: false, code: 'INVALID_CREDENTIALS', message: 'A different message' }
      })
    );

    await (component as any).onSubmit(createSubmitEvent());

    expect((component as any).error()).toBe('apiErrors.codes.INVALID_CREDENTIALS');
  });
});
