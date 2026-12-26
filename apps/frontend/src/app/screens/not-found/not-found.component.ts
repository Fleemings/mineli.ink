import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { UnicornBackground } from '../../shared/components/unicorn-background/unicorn-background';

@Component({
  selector: 'app-not-found-component',
  standalone: true,
  imports: [TranslatePipe, UnicornBackground],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './not-found.component.html',
  styleUrl: './not-found.component.sass'
})
export class NotFoundComponent {
  private readonly router = inject(Router);

  protected async goHome(): Promise<void> {
    await this.router.navigateByUrl('/');
  }
}
