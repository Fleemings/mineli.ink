import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { ForgotPasswordComponent } from './forgot-password.component';
import { AuthService } from '../../core/services/auth/auth.service';

describe('ForgotPasswordComponent', () => {
  let fixture: ComponentFixture<ForgotPasswordComponent>;
  let component: ForgotPasswordComponent;

  const authMock = {
    forgotPassword: vi.fn()
  } as Partial<AuthService>;

  function createSubmitEvent(): Event {
    const event = new Event('submit', { cancelable: true });
    vi.spyOn(event, 'preventDefault');
    return event;
  }

  beforeEach(async () => {
    authMock.forgotPassword = vi.fn();

    await TestBed.configureTestingModule({
      imports: [ForgotPasswordComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: authMock }]
    }).compileComponents();

    fixture = TestBed.createComponent(ForgotPasswordComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('does not submit invalid form', async () => {
    await (component as any).onSubmit(createSubmitEvent());

    expect(authMock.forgotPassword).not.toHaveBeenCalled();
  });

  it('shows success message when forgot password succeeds', async () => {
    (component as any).formModel.set({ email: 'jane@example.com' });
    (authMock.forgotPassword as ReturnType<typeof vi.fn>).mockResolvedValue({
      message: 'If this email exists, a reset link has been sent.'
    });

    await (component as any).onSubmit(createSubmitEvent());

    expect(authMock.forgotPassword).toHaveBeenCalledWith({ email: 'jane@example.com' });
    expect((component as any).success()).toBe(true);
    expect((component as any).error()).toBeNull();
  });

  it('shows error message when forgot password fails', async () => {
    (component as any).formModel.set({ email: 'jane@example.com' });
    (authMock.forgotPassword as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('fail'));

    await (component as any).onSubmit(createSubmitEvent());

    expect((component as any).success()).toBe(false);
    expect((component as any).error()).toBe('apiErrors.generic');
  });
});
