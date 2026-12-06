import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { ScrambleTitleDirective } from '../../shared/directives/scramble-title.directive';

interface FaqItem {
  id: string;
  questionKey: string;
  answerKey: string;
}

@Component({
  selector: 'app-faq',
  standalone: true,
  imports: [TranslatePipe, ScrambleTitleDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './faq.html',
  styleUrl: './faq.sass'
})
export class Faq {
  protected readonly faqItems: readonly FaqItem[] = [
    {
      id: 'schedule',
      questionKey: 'faq.categories.aboutTattoo.items.schedule.question',
      answerKey: 'faq.categories.aboutTattoo.items.schedule.answer'
    },
    {
      id: 'flashSelection',
      questionKey: 'faq.categories.aboutTattoo.items.flashSelection.question',
      answerKey: 'faq.categories.aboutTattoo.items.flashSelection.answer'
    },
    {
      id: 'healing',
      questionKey: 'faq.categories.aboutTattoo.items.healing.question',
      answerKey: 'faq.categories.aboutTattoo.items.healing.answer'
    }
  ];
}
