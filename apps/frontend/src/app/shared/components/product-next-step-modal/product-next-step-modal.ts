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
import { TranslatePipe } from '../../../pipes/translate.pipe';
import {
  closeDialogElement,
  handleDialogKeydown,
  restoreDialogFocus
} from '../../../screens/flashes/dialog.utils';

@Component({
  selector: 'app-product-next-step-modal',
  standalone: true,
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './product-next-step-modal.html',
  styleUrl: './product-next-step-modal.sass'
})
export class ProductNextStepModal {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly productLabel = input<string | null>(null);

  readonly closed = output<void>();
  readonly onlyThisSelected = output<void>();
  readonly continueSelected = output<void>();

  private readonly dialogElementRef = viewChild<ElementRef<HTMLDialogElement>>('dialogElement');
  private readonly closeButtonRef = viewChild<ElementRef<HTMLButtonElement>>('closeButton');
  private previouslyFocusedElement: HTMLElement | null = null;

  constructor() {
    effect(() => {
      if (this.productLabel()) {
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
    if (event.target === this.dialogElement()) {
      this.dismiss();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    const dialogEl = this.dialogElement();
    if (!dialogEl) {
      return;
    }
    handleDialogKeydown(event, dialogEl, this.document, () => this.dismiss());
  }

  protected onOnlyThis(): void {
    this.onlyThisSelected.emit();
  }

  protected onContinue(): void {
    this.continueSelected.emit();
  }

  protected dismiss(): void {
    closeDialogElement(this.dialogElement(), () => this.onDialogClosed());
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

    if (this.isBrowser) {
      queueMicrotask(() => this.closeButtonRef()?.nativeElement.focus());
      this.document.body.style.overflow = 'hidden';
    }
  }

  private closeDialog(): void {
    closeDialogElement(this.dialogElement());
  }

  private restoreFocus(): void {
    restoreDialogFocus(this.document, this.isBrowser, this.previouslyFocusedElement);
    this.previouslyFocusedElement = null;
  }
}
