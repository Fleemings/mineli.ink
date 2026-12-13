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

export type SubmissionStatusVariant = 'success' | 'error';

const DEFAULT_AUTO_DISMISS_MS = 8000;

/**
 * Non-blocking "submission result" toast: unlike `ConfirmationModal` it never traps
 * focus or blocks the rest of the page — it just floats on top, auto-dismisses after
 * `autoDismissMs`, and also dismisses as soon as the user clicks *anywhere* on the
 * page (including on the toast itself). There's no confirm/close button; dismissal is
 * always driven by the timeout or the global click, and reported via `(dismissed)` so
 * the consumer can clear whichever state (`submitted`/`submitError`) is driving it.
 */
@Component({
  selector: 'app-submission-status',
  standalone: true,
  imports: [TranslatePipe],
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
