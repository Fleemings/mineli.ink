import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Header } from './shared/components/header/header';
import { Footer } from './shared/components/footer/footer';
import { TemporaryBuilding } from './screens/temporary-building/temporary-building';
import { environment } from '../environments/environment';
import { LandingArea } from './screens/landing-area/landing-area';
import { Flashes } from './screens/flashes/flashes';
import { Booking } from './screens/booking/booking';
import { Faq } from './screens/faq/faq';
import { SectionScrollNavigationDirective } from './shared/directives/section-scroll-navigation.directive';
import { Reviews } from './screens/reviews/reviews';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    Header,
    Footer,
    TemporaryBuilding,
    LandingArea,
    Flashes,
    Booking,
    Reviews,
    Faq,
    SectionScrollNavigationDirective
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.sass'
})
export class App {
  protected readonly isUnderConstruction = environment.maintenanceMode;
}
