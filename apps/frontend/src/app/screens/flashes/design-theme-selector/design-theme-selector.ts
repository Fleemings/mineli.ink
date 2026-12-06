import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '../../../pipes/translate.pipe';

export type FlashTheme = 'Botanica' | 'Criaturas' | 'borboletas' | 'Oceano';

export type ThemeOption = {
  value: FlashTheme;
  labelKey: string;
};

@Component({
  selector: 'app-design-theme-selector',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './design-theme-selector.html',
  styleUrl: './design-theme-selector.sass',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DesignThemeSelector {
  readonly options = input.required<readonly ThemeOption[]>();
  readonly selectedTheme = input<FlashTheme | null>(null);

  readonly themeSelected = output<FlashTheme | null>();

  protected onSelectTheme(theme: FlashTheme): void {
    const nextTheme = this.selectedTheme() === theme ? null : theme;
    this.themeSelected.emit(nextTheme);
  }
}
