import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LandingArea } from '../landing-area/landing-area';
import { Flashes } from '../flashes/flashes';
import { Booking } from '../booking/booking';
import { Reviews } from '../reviews/reviews';
import { Faq } from '../faq/faq';
import { SectionScrollNavigationDirective } from '../../shared/directives/section-scroll-navigation.directive';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [LandingArea, Flashes, Booking, Reviews, Faq, SectionScrollNavigationDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html'
})
export class Home {}
