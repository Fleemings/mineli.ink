import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  effect,
  inject,
  input,
  output
} from '@angular/core';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import type { ApiErrorDetailView } from '../../../core/api/api-error.utils';
import { ApiErrorDetails } from '../api-error-details/api-error-details';

export type SubmissionStatusVariant = 'success' | 'error';

const DEFAULT_AUTO_DISMISS_MS = 8000;

@Component({
  selector: 'app-submission-status',
  standalone: true,
  imports: [TranslatePipe, ApiErrorDetails],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './submission-status.html',
  styleUrl: './submission-status.sass'
})
export class SubmissionStatus {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly isOpen = input.required<boolean>();
  readonly variant = input.required<SubmissionStatusVariant>();
  readonly titleKey = input.required<string>();
  readonly messageKey = input.required<string>();
  readonly errorDetails = input<readonly ApiErrorDetailView[]>([]);
  readonly autoDismissMs = input<number>(DEFAULT_AUTO_DISMISS_MS);

  readonly dismissed = output<void>();

  constructor() {
    effect((onCleanup) => {
      if (!this.isOpen() || !this.isBrowser) {
        return;
      }

      const timeoutId = this.document.defaultView?.setTimeout(
        () => this.dismiss(),
        this.autoDismissMs()
      );
      const onDocumentClick = () => this.dismiss();
      // Capture phase so this still fires even if a descendant's own click handler
      // calls `stopPropagation()`.
      this.document.addEventListener('click', onDocumentClick, { capture: true });

      onCleanup(() => {
        if (timeoutId !== undefined) {
          this.document.defaultView?.clearTimeout(timeoutId);
        }
        this.document.removeEventListener('click', onDocumentClick, { capture: true });
      });
    });
  }

  private dismiss(): void {
    this.dismissed.emit();
  }
}
