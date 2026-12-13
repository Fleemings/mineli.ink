import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import { Flash } from '../flashes.model';
import { RequestCtaButton } from '../../../shared/components/request-cta-button/request-cta-button';
import { ImageCarousel } from '../../../shared/components/image-carousel/image-carousel';

@Component({
  selector: 'app-flash-card',
  standalone: true,
  imports: [TranslatePipe, CurrencyPipe, RequestCtaButton, ImageCarousel],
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
