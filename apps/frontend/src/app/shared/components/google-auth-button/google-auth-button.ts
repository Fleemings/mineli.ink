import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  inject,
  signal,
  output
} from '@angular/core';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import { AuthService } from '../../../core/services/auth/auth.service';
import { LoggerService } from '../../../core/services/logger/logger.service';
import { LoadingSpinner } from '../loading-spinner/loading-spinner';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (options: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            element: HTMLElement,
            options: {
              type: 'standard';
              theme: 'outline' | 'filled_blue' | 'filled_black';
              text: 'signin_with' | 'signup_with' | 'continue_with';
              size: 'large' | 'medium' | 'small';
              width?: number;
            }
          ) => void;
        };
      };
    };
  }
}

let googleScriptPromise: Promise<void> | null = null;
type GoogleIdentityApi = NonNullable<NonNullable<NonNullable<Window['google']>['accounts']>['id']>;
type CredentialHandler = (response: { credential?: string }) => void;
type GoogleSession = { clientId: string; handler?: CredentialHandler };
const googleSessions = new WeakMap<GoogleIdentityApi, GoogleSession>();

@Component({
  selector: 'app-google-auth-button',
  standalone: true,
  imports: [TranslatePipe, LoadingSpinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './google-auth-button.html'
})
export class GoogleAuthButton implements AfterViewInit, OnDestroy {
  @ViewChild('googleButtonHost', { static: true })
  private readonly host?: ElementRef<HTMLDivElement>;

  readonly tokenReceived = output<string>();

  private readonly auth = inject(AuthService);
  private readonly logger = inject(LoggerService);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  private destroyed = false;
  private googleSession?: GoogleSession;
  private readonly handleCredential: CredentialHandler = (response) => {
    if (response.credential && !this.destroyed) {
      this.tokenReceived.emit(response.credential);
    }
  };

  async ngAfterViewInit(): Promise<void> {
    if (typeof document === 'undefined') {
      this.loading.set(false);
      return;
    }

    try {
      const { clientId } = await this.auth.getGoogleConfig();
      await this.ensureGoogleScript();
      if (this.destroyed || !this.host?.nativeElement) {
        return;
      }
      const googleId = window.google?.accounts?.id;
      if (!googleId) {
        throw new Error('Google Identity Services is unavailable');
      }
      this.connectGoogleSession(googleId, clientId);
      googleId.renderButton(this.host.nativeElement, {
        type: 'standard',
        theme: 'outline',
        text: 'continue_with',
        size: 'large',
        width: 280
      });
    } catch (error) {
      this.logger.error('Failed to initialize Google sign-in', error);
      if (!this.destroyed) {
        this.failed.set(true);
      }
    } finally {
      if (!this.destroyed) {
        this.loading.set(false);
      }
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (this.googleSession?.handler === this.handleCredential) {
      this.googleSession.handler = undefined;
    }
  }

  private connectGoogleSession(googleId: GoogleIdentityApi, clientId: string): void {
    let session = googleSessions.get(googleId);
    if (session && session.clientId !== clientId) {
      throw new Error('Google Identity Services was initialized with a different client ID');
    }
    if (!session) {
      const created: GoogleSession = { clientId };
      googleId.initialize({
        client_id: clientId,
        callback: (response) => created.handler?.(response)
      });
      googleSessions.set(googleId, created);
      session = created;
    }
    session.handler = this.handleCredential;
    this.googleSession = session;
  }

  private async ensureGoogleScript(): Promise<void> {
    if (window.google?.accounts?.id) {
      return;
    }

    googleScriptPromise ??= new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      const timeout = window.setTimeout(() => {
        script.remove();
        reject(new Error('Timed out loading Google script'));
      }, 15000);
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => {
        window.clearTimeout(timeout);
        if (!window.google?.accounts?.id) {
          script.remove();
          reject(new Error('Google Identity Services is unavailable'));
          return;
        }
        resolve();
      };
      script.onerror = () => {
        window.clearTimeout(timeout);
        script.remove();
        reject(new Error('Failed to load Google script'));
      };
      document.head.appendChild(script);
    }).catch((error: unknown) => {
      googleScriptPromise = null;
      throw error;
    });
    await googleScriptPromise;
  }
}
