import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { RegisterComponent } from './register.component';
import { AuthService } from '../../core/services/auth/auth.service';
import { I18nService } from '../../core/services/i18n/i18n.service';

describe('RegisterComponent', () => {
  let fixture: ComponentFixture<RegisterComponent>;
  let component: RegisterComponent;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  const authMock = {
    register: vi.fn(),
    googleLogin: vi.fn()
  } as Partial<AuthService>;

  function createSubmitEvent(): Event {
    const event = new Event('submit', { cancelable: true });
    vi.spyOn(event, 'preventDefault');
    return event;
  }

  beforeEach(async () => {
    authMock.register = vi.fn();
    authMock.googleLogin = vi.fn();

    await TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: authMock }]
    }).compileComponents();

    fixture = TestBed.createComponent(RegisterComponent);
    component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'parseUrl').mockReturnValue({ queryParams: {} } as never);
    navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
  });

  it('does not submit invalid form', async () => {
    await (component as any).onSubmit(createSubmitEvent());

    expect(authMock.register).not.toHaveBeenCalled();
  });

  it('does not submit a password that fails the new policy', async () => {
    (component as any).formModel.set({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'password123'
    });

    await (component as any).onSubmit(createSubmitEvent());

    expect(authMock.register).not.toHaveBeenCalled();
  });

  it('submits valid registration and navigates to home', async () => {
    (component as any).formModel.set({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'Password123!'
    });
    (authMock.register as ReturnType<typeof vi.fn>).mockResolvedValue({
      user: { id: 'u1', name: 'Jane', email: 'jane@example.com', role: 'client' }
    });

    await (component as any).onSubmit(createSubmitEvent());

    expect(authMock.register).toHaveBeenCalledWith({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'Password123!'
    });
    expect(navigateSpy).toHaveBeenCalledWith('/');
  });

  it('shows email-already-registered error on 409', async () => {
    (component as any).formModel.set({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'Password123!'
    });
    (authMock.register as ReturnType<typeof vi.fn>).mockRejectedValue(
      new HttpErrorResponse({
        status: 409,
        error: { success: false, code: 'EMAIL_ALREADY_REGISTERED', message: 'A different message' }
      })
    );

    await (component as any).onSubmit(createSubmitEvent());

    expect((component as any).error()).toBe('apiErrors.codes.EMAIL_ALREADY_REGISTERED');
  });

  it('shows all translated validation details with their field', async () => {
    TestBed.inject(I18nService).setLocale('pt-BR');
    (component as any).formModel.set({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'Password123!'
    });
    (authMock.register as ReturnType<typeof vi.fn>).mockRejectedValue(
      new HttpErrorResponse({
        status: 400,
        error: {
          success: false,
          code: 'VALIDATION_FAILED',
          message: 'Server message',
          details: [
            { field: 'password', code: 'PASSWORD_UPPERCASE', message: 'Server message' },
            { field: 'password', code: 'PASSWORD_NUMBER', message: 'Server message' }
          ]
        }
      })
    );

    await (component as any).onSubmit(createSubmitEvent());
    fixture.detectChanges();

    const messages = Array.from(
      fixture.nativeElement.querySelectorAll('app-api-error-details li')
    ).map((item) => (item as HTMLElement).textContent?.trim());
    expect(messages).toEqual(['Senha: Inclua uma letra maiúscula.', 'Senha: Inclua um número.']);
  });
});
