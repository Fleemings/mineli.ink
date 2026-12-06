import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { I18nService } from '../core/services/i18n/i18n.service';
import { TranslatePipe } from './translate.pipe';

describe('TranslatePipe', () => {
  it('delegates translation to I18nService', () => {
    const i18nMock = {
      translate: vi.fn().mockReturnValue('translated value')
    };

    TestBed.configureTestingModule({
      providers: [TranslatePipe, { provide: I18nService, useValue: i18nMock }]
    });

    const pipe = TestBed.inject(TranslatePipe);
    const result = pipe.transform('booking.title', { count: 2 });

    expect(result).toBe('translated value');
    expect(i18nMock.translate).toHaveBeenCalledWith('booking.title', { count: 2 });
  });
});
