import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import { passwordRequirements } from '../../forms/password-policy';

@Component({
  selector: 'app-password-field',
  standalone: true,
  imports: [FormField, TranslatePipe],
  templateUrl: './password-field.html',
  styleUrl: './password-field.sass',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PasswordField {
  readonly field = input.required<FieldTree<string>>();
  readonly inputId = input.required<string>();
  readonly autocomplete = input<'current-password' | 'new-password'>('current-password');
  readonly showRequirements = input(false);

  protected readonly visible = signal(false);
  protected readonly requirements = computed(() => {
    const result = passwordRequirements(this.field()().value());
    return [
      { key: 'length', met: result.length },
      { key: 'uppercase', met: result.uppercase },
      { key: 'number', met: result.number },
      { key: 'symbol', met: result.symbol }
    ];
  });
  protected readonly interacted = computed(
    () => this.field()().dirty() || this.field()().touched()
  );
}
