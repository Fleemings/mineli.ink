import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, email, form, pattern, required, validate } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth/auth.service';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { GoogleAuthButton } from '../../shared/components/google-auth-button/google-auth-button';
import { AuthSubmit } from '../../shared/components/auth-submit/auth-submit';
import { PasswordField } from '../../shared/components/password-field/password-field';
import { isValidNewPassword } from '../../shared/forms/password-policy';
import { readApiError, type ApiErrorDetailView } from '../../core/api/api-error.utils';
import { ApiErrorDetails } from '../../shared/components/api-error-details/api-error-details';
import { readReturnToUrl } from '../../core/services/auth/auth-return-to.utils';
import { AuthenticationShell } from '../../shared/components/authentication-shell/authentication-shell';

type RegisterFormModel = {
  name: string;
  email: string;
  password: string;
};

const NAME_MIN_LENGTH_PATTERN = /^.{2,}$/;
@Component({
  selector: 'app-register-component',
  standalone: true,
  imports: [
    FormField,
    TranslatePipe,
    GoogleAuthButton,
    AuthSubmit,
    PasswordField,
    AuthenticationShell,
    ApiErrorDetails
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register.component.html'
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorDetails = signal<ApiErrorDetailView[]>([]);

  protected readonly formModel = signal<RegisterFormModel>({
    name: '',
    email: '',
    password: ''
  });
  protected readonly registerForm = form(this.formModel, (path) => {
    required(path.name);
    pattern(path.name, NAME_MIN_LENGTH_PATTERN);
    required(path.email);
    email(path.email);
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

    this.registerForm().markAsTouched();
    if (this.registerForm().invalid()) {
      return;
    }

    this.submitting.set(true);
    this.error.set(null);
    this.errorDetails.set([]);
    try {
      const { name, email: inputEmail, password } = this.formModel();
      await this.auth.register({
        name: name.trim(),
        email: inputEmail.trim(),
        password: String(password)
      });
      await this.router.navigateByUrl(readReturnToUrl(this.router));
    } catch (error) {
      this.setApiError(error);
    } finally {
      this.submitting.set(false);
    }
  }

  private setApiError(error: unknown): void {
    const apiError = readApiError(error);
    this.error.set(apiError.messageKey);
    this.errorDetails.set(apiError.details);
  }

  protected async onGoogleToken(token: string): Promise<void> {
    if (this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    this.errorDetails.set([]);
    try {
      await this.auth.googleLogin({ idToken: token });
      await this.router.navigateByUrl(readReturnToUrl(this.router));
    } catch (error) {
      this.setApiError(error);
    } finally {
      this.submitting.set(false);
    }
  }
}
