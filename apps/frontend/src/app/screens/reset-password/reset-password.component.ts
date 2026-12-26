import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { form, required, validate } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/auth/auth.service';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { AuthSubmit } from '../../shared/components/auth-submit/auth-submit';
import { PasswordField } from '../../shared/components/password-field/password-field';
import { isValidNewPassword } from '../../shared/forms/password-policy';
import { AuthenticationShell } from '../../shared/components/authentication-shell/authentication-shell';
import { readApiError, type ApiErrorDetailView } from '../../core/api/api-error.utils';
import { ApiErrorDetails } from '../../shared/components/api-error-details/api-error-details';

type ResetPasswordFormModel = {
  password: string;
};

@Component({
  selector: 'app-reset-password-component',
  standalone: true,
  imports: [TranslatePipe, AuthSubmit, PasswordField, AuthenticationShell, ApiErrorDetails],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reset-password.component.html'
})
export class ResetPasswordComponent {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorDetails = signal<ApiErrorDetailView[]>([]);

  protected readonly formModel = signal<ResetPasswordFormModel>({
    password: ''
  });
  protected readonly resetPasswordForm = form(this.formModel, (path) => {
    required(path.password);
    validate(path.password, ({ value }) =>
      isValidNewPassword(value()) ? null : { kind: 'passwordPolicy' }
    );
  });

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.submitting()) {
      return;
    }

    this.resetPasswordForm().markAsTouched();
    if (this.resetPasswordForm().invalid()) {
      return;
    }

    const token = this.route.snapshot.queryParamMap.get('token') ?? '';
    if (!token) {
      this.error.set('auth.errors.resetTokenMissing');
      return;
    }

    this.submitting.set(true);
    this.error.set(null);
    this.errorDetails.set([]);
    try {
      await this.auth.resetPassword({
        token,
        password: String(this.formModel().password)
      });
      await this.router.navigateByUrl('/');
    } catch (error) {
      const apiError = readApiError(error);
      this.error.set(apiError.messageKey);
      this.errorDetails.set(apiError.details);
    } finally {
      this.submitting.set(false);
    }
  }
}
