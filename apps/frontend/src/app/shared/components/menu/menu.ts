import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface MenuItem {
  id: string;
  label: string;
  href?: string;
  active?: boolean;
}

export interface MenuSelection {
  id: string;
  event: MouseEvent;
}

@Component({
  selector: 'app-menu',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './menu.html',
  styleUrl: './menu.sass'
})
export class Menu {
  readonly items = input.required<readonly MenuItem[]>();
  readonly open = input(false);
  readonly variant = input<'navigation' | 'panel'>('panel');
  readonly alwaysVisible = input(false);
  readonly heading = input<string | null>(null);
  readonly label = input.required<string>();
  readonly showPrefix = input(false);
  readonly selected = output<MenuSelection>();
}
