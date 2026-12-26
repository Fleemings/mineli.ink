import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import { LoadingSpinner } from '../loading-spinner/loading-spinner';

@Component({
  selector: 'app-auth-submit',
  standalone: true,
  imports: [TranslatePipe, LoadingSpinner],
  template: `
    <button type="submit" [disabled]="submitting()">
      @if (submitting()) {
        <app-loading-spinner [labelKey]="loadingKey()" />
      } @else {
        {{ labelKey() | translate }}
      }
    </button>
  `,
  styles: ['button\n  width: 100%'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AuthSubmit {
  readonly submitting = input(false);
  readonly labelKey = input.required<string>();
  readonly loadingKey = input.required<string>();
}
