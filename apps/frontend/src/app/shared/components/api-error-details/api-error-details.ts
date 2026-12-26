import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ApiErrorDetailView } from '../../../core/api/api-error.utils';
import { TranslatePipe } from '../../../pipes/translate.pipe';

@Component({
  selector: 'app-api-error-details',
  standalone: true,
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (details().length) {
      <ul>
        @for (detail of details(); track $index) {
          <li>{{ detail.fieldKey | translate }}: {{ detail.messageKey | translate }}</li>
        }
      </ul>
    }
  `
})
export class ApiErrorDetails {
  readonly details = input.required<readonly ApiErrorDetailView[]>();
}
