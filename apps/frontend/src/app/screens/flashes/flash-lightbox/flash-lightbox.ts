import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  effect,
  inject,
  input,
  output,
  viewChild
} from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import { trapDialogFocus } from '../dialog-focus-trap.util';
import { Flash } from '../flashes.model';
import { RequestCtaButton } from '../../../shared/components/request-cta-button/request-cta-button';

/**
 * Accessible image lightbox built on the native `<dialog>` element, following the same
 * pattern as `ConfirmationModal` (top-layer rendering, focus trap, Escape handling,
 * backdrop dismissal, focus restoration) but tailored to display a single flash image
 * at any aspect ratio without breaking layout.
 */
@Component({
  selector: 'app-flash-lightbox',
  standalone: true,
  imports: [TranslatePipe, CurrencyPipe, RequestCtaButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './flash-lightbox.html',
  styleUrl: './flash-lightbox.sass'
})
export class FlashLightbox {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly flash = input<Flash | null>(null);

  readonly closed = output<void>();
  readonly requestSelected = output<Flash>();

  private readonly dialogElementRef = viewChild<ElementRef<HTMLDialogElement>>('dialogElement');
  private readonly closeButtonRef = viewChild<ElementRef<HTMLButtonElement>>('closeButton');

  private previouslyFocusedElement: HTMLElement | null = null;
  private openedAt = 0;

  constructor() {
    effect(() => {
      if (this.flash()) {
        this.openDialog();
      } else {
        this.closeDialog();
      }
    });
  }

  protected onCancel(event: Event): void {
    event.preventDefault();
    this.dismiss();
  }

  protected onDialogClosed(): void {
    this.restoreFocus();
    this.closed.emit();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (Date.now() - this.openedAt < 240) {
      return;
    }
    if (event.target === this.dialogElement()) {
      this.dismiss();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.dismiss();
      return;
    }

    if (event.key === 'Tab') {
      const dialogEl = this.dialogElement();
      if (dialogEl) {
        trapDialogFocus(event, dialogEl, this.document);
      }
    }
  }

  protected dismiss(): void {
    const dialogEl = this.dialogElement();
    if (!dialogEl?.open) {
      return;
    }

    if (typeof dialogEl.close === 'function') {
      dialogEl.close();
    } else {
      dialogEl.removeAttribute('open');
      this.onDialogClosed();
    }
  }

  protected onRequestClicked(): void {
    const activeFlash = this.flash();
    if (!activeFlash || activeFlash.status !== 'available') {
      return;
    }

    this.requestSelected.emit(activeFlash);
    this.dismiss();
  }

  private dialogElement(): HTMLDialogElement | undefined {
    return this.dialogElementRef()?.nativeElement;
  }

  private openDialog(): void {
    const dialogEl = this.dialogElement();
    if (!dialogEl || dialogEl.open) {
      return;
    }

    if (this.isBrowser) {
      this.previouslyFocusedElement = this.document.activeElement as HTMLElement | null;
    }

    if (typeof dialogEl.showModal === 'function') {
      dialogEl.showModal();
    } else {
      dialogEl.setAttribute('open', '');
    }
    this.openedAt = Date.now();

    if (this.isBrowser) {
      queueMicrotask(() => this.closeButtonRef()?.nativeElement.focus());
      this.document.body.style.overflow = 'hidden';
    }
  }

  private closeDialog(): void {
    const dialogEl = this.dialogElement();
    if (!dialogEl?.open) {
      return;
    }

    if (typeof dialogEl.close === 'function') {
      dialogEl.close();
    } else {
      dialogEl.removeAttribute('open');
    }
  }

  private restoreFocus(): void {
    if (this.isBrowser) {
      this.document.body.style.overflow = '';
    }
    this.previouslyFocusedElement?.focus();
    this.previouslyFocusedElement = null;
  }
}
