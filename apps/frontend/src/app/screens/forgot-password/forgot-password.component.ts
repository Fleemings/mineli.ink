import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, email, form, required } from '@angular/forms/signals';
import { AuthService } from '../../core/services/auth/auth.service';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { AuthSubmit } from '../../shared/components/auth-submit/auth-submit';
import { AuthenticationShell } from '../../shared/components/authentication-shell/authentication-shell';
import { readApiError, type ApiErrorDetailView } from '../../core/api/api-error.utils';
import { ApiErrorDetails } from '../../shared/components/api-error-details/api-error-details';

type ForgotPasswordFormModel = {
  email: string;
};

@Component({
  selector: 'app-forgot-password-component',
  standalone: true,
  imports: [FormField, TranslatePipe, AuthSubmit, AuthenticationShell, ApiErrorDetails],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './forgot-password.component.html'
})
export class ForgotPasswordComponent {
  private readonly auth = inject(AuthService);

  protected readonly submitting = signal(false);
  protected readonly success = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorDetails = signal<ApiErrorDetailView[]>([]);

  protected readonly formModel = signal<ForgotPasswordFormModel>({
    email: ''
  });
  protected readonly forgotPasswordForm = form(this.formModel, (path) => {
    required(path.email);
    email(path.email);
  });

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.submitting()) {
      return;
    }

    this.forgotPasswordForm().markAsTouched();
    if (this.forgotPasswordForm().invalid()) {
      return;
    }

    this.submitting.set(true);
    this.error.set(null);
    this.errorDetails.set([]);
    this.success.set(false);
    try {
      await this.auth.forgotPassword({ email: this.formModel().email.trim() });
      this.success.set(true);
    } catch (error) {
      const apiError = readApiError(error);
      this.error.set(apiError.messageKey);
      this.errorDetails.set(apiError.details);
    } finally {
      this.submitting.set(false);
    }
  }
}
