import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '../../../pipes/translate.pipe';

@Component({
  selector: 'app-request-cta-button',
  standalone: true,
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './request-cta-button.html',
  styleUrl: './request-cta-button.sass'
})
export class RequestCtaButton {
  readonly labelKey = input('flashes.card.cta');
  readonly disabled = input(false);
  readonly type = input<'button' | 'submit'>('button');

  readonly pressed = output<void>();

  protected onPressed(): void {
    this.pressed.emit();
  }
}
