import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../../core/services/auth/auth.service';
import { ResetPasswordComponent } from './reset-password.component';

describe('ResetPasswordComponent', () => {
  const resetPassword = vi.fn();

  beforeEach(async () => {
    resetPassword.mockReset();
    await TestBed.configureTestingModule({
      imports: [ResetPasswordComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ token: 'reset-token' }) } }
        },
        { provide: AuthService, useValue: { resetPassword } }
      ]
    }).compileComponents();
  });

  it('rejects weak passwords and submits a compliant password', async () => {
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();

    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    const formElement: HTMLFormElement = fixture.nativeElement.querySelector('form');
    input.value = 'password123';
    input.dispatchEvent(new Event('input'));
    formElement.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
    expect(resetPassword).not.toHaveBeenCalled();
    expect(input.getAttribute('aria-invalid')).toBe('true');

    resetPassword.mockResolvedValue({});
    input.value = 'Password123!';
    input.dispatchEvent(new Event('input'));
    formElement.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(resetPassword).toHaveBeenCalledWith({ token: 'reset-token', password: 'Password123!' });
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });
});
