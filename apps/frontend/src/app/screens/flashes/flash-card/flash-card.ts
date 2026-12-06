import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import { Flash } from '../flashes.model';
import { RequestCtaButton } from '../../../shared/components/request-cta-button/request-cta-button';

@Component({
  selector: 'app-flash-card',
  standalone: true,
  imports: [TranslatePipe, CurrencyPipe, RequestCtaButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './flash-card.html',
  styleUrl: './flash-card.sass'
})
export class FlashCard {
  readonly flash = input.required<Flash>();

  readonly imageSelected = output<Flash>();
  readonly requestSelected = output<Flash>();

  protected onImageActivated(): void {
    this.imageSelected.emit(this.flash());
  }

  protected onImageKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.onImageActivated();
    }
  }

  protected isAvailable(): boolean {
    return this.flash().status === 'available';
  }

  protected onRequestClicked(): void {
    if (!this.isAvailable()) {
      return;
    }
    this.requestSelected.emit(this.flash());
  }
}
