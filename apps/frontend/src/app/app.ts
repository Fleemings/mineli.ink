import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Header } from './shared/components/header/header';
import { Footer } from './shared/components/footer/footer';
import { TemporaryBuilding } from './screens/temporary-building/temporary-building';
import { environment } from '../environments/environment';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [Header, Footer, TemporaryBuilding, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.sass'
})
export class App {
  protected readonly isUnderConstruction = environment.maintenanceMode;
}
