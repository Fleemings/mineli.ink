import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
  signal
} from '@angular/core';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import { SwipeNavigationDirective } from '../../directives/swipe-navigation.directive';

@Component({
  selector: 'app-image-carousel',
  imports: [TranslatePipe, SwipeNavigationDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './image-carousel.html',
  styleUrl: './image-carousel.sass'
})
export class ImageCarousel {
  readonly images = input.required<readonly string[]>();
  readonly name = input.required<string>();
  readonly activated = output<void>();
  protected readonly index = linkedSignal(() => {
    this.images();
    return 0;
  });
  protected readonly offset = signal(0);
  protected readonly canPrevious = computed(() => this.index() > 0);
  protected readonly canNext = computed(() => this.index() < this.images().length - 1);
  protected readonly transform = computed(
    () => `translateX(calc(-${this.index() * 100}% + ${this.offset()}px))`
  );

  protected previous(): void {
    if (this.canPrevious()) this.index.update((index) => index - 1);
  }

  protected next(): void {
    if (this.canNext()) this.index.update((index) => index + 1);
  }

  protected onOffset(offset: number): void {
    this.offset.set(
      (offset > 0 && !this.canPrevious()) || (offset < 0 && !this.canNext()) ? 0 : offset
    );
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      if (event.key === 'ArrowLeft') this.previous();
      else this.next();
    }
  }
}
