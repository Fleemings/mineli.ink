import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { LoggerService } from './logger.service';

describe('LoggerService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  it('prefixes error logs consistently', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const service = TestBed.inject(LoggerService);
    const error = new Error('boom');

    service.error('Message', error);

    expect(consoleSpy).toHaveBeenCalledWith('[ERROR] Message', error);
    consoleSpy.mockRestore();
  });
});
