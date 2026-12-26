import { ChangeDetectionStrategy, Component, ViewEncapsulation, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import { UnicornBackground } from '../unicorn-background/unicorn-background';

@Component({
  selector: 'app-authentication-shell',
  standalone: true,
  imports: [RouterLink, TranslatePipe, UnicornBackground],
  templateUrl: './authentication-shell.html',
  styleUrl: './authentication-shell.sass',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None
})
export class AuthenticationShell {
  readonly titleKey = input.required<string>();
  readonly subtitlePrefixKey = input.required<string>();
  readonly subtitleCtaKey = input.required<string>();
  readonly subtitleCtaRoute = input.required<string>();
  readonly showSocial = input(true);
  readonly showDivider = input(true);
  readonly showTerms = input(true);
}
