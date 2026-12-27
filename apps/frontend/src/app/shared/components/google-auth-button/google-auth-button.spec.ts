import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from '../../../core/services/auth/auth.service';
import { LoggerService } from '../../../core/services/logger/logger.service';
import { GoogleAuthButton } from './google-auth-button';

describe('GoogleAuthButton', () => {
  const getGoogleConfig = vi.fn();
  const logger = { error: vi.fn() };
  const initialize = vi.fn();
  const renderButton = vi.fn();
  const originalGoogle = window.google;

  beforeEach(async () => {
    getGoogleConfig.mockReset();
    logger.error.mockReset();
    initialize.mockReset();
    renderButton.mockReset();
    window.google = { accounts: { id: { initialize, renderButton } } };
    await TestBed.configureTestingModule({
      imports: [GoogleAuthButton],
      providers: [
        { provide: AuthService, useValue: { getGoogleConfig } },
        { provide: LoggerService, useValue: logger }
      ]
    }).compileComponents();
  });

  afterEach(() => {
    window.google = originalGoogle;
  });

  it('initializes the Google button with the runtime client ID', async () => {
    getGoogleConfig.mockResolvedValue({ clientId: 'public-client-id' });
    const fixture = TestBed.createComponent(GoogleAuthButton);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    await vi.waitFor(() =>
      expect(initialize).toHaveBeenCalledWith(
        expect.objectContaining({ client_id: 'public-client-id' })
      )
    );
    expect(renderButton).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('.bi-google')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Continue with Google');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('emits credentials supplied by the official Google button', async () => {
    getGoogleConfig.mockResolvedValue({ clientId: 'public-client-id' });
    const fixture = TestBed.createComponent(GoogleAuthButton);
    const received = vi.fn();
    fixture.componentInstance.tokenReceived.subscribe(received);
    fixture.detectChanges();
    await fixture.whenStable();
    await vi.waitFor(() => expect(initialize).toHaveBeenCalledOnce());
    const options = initialize.mock.calls[0][0] as {
      callback: (response: { credential: string }) => void;
    };
    options.callback({ credential: 'google-credential' });
    expect(received).toHaveBeenCalledWith('google-credential');
  });

  it('reports configuration failures visibly', async () => {
    getGoogleConfig.mockRejectedValue(new Error('Configuration unavailable'));
    const fixture = TestBed.createComponent(GoogleAuthButton);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(logger.error).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
    expect(initialize).not.toHaveBeenCalled();
  });

  it('reuses initialization and delivers credentials only to the current button', async () => {
    getGoogleConfig.mockResolvedValue({ clientId: 'public-client-id' });
    const first = TestBed.createComponent(GoogleAuthButton);
    const firstReceived = vi.fn();
    first.componentInstance.tokenReceived.subscribe(firstReceived);
    first.detectChanges();
    await first.whenStable();
    await vi.waitFor(() => expect(renderButton).toHaveBeenCalledOnce());

    const second = TestBed.createComponent(GoogleAuthButton);
    const secondReceived = vi.fn();
    second.componentInstance.tokenReceived.subscribe(secondReceived);
    second.detectChanges();
    await second.whenStable();
    await vi.waitFor(() => expect(renderButton).toHaveBeenCalledTimes(2));
    first.destroy();

    expect(initialize).toHaveBeenCalledOnce();
    expect(renderButton).toHaveBeenCalledTimes(2);
    const options = initialize.mock.calls[0][0] as {
      callback: (response: { credential: string }) => void;
    };
    options.callback({ credential: 'current-credential' });
    expect(firstReceived).not.toHaveBeenCalled();
    expect(secondReceived).toHaveBeenCalledWith('current-credential');
    second.destroy();
    options.callback({ credential: 'late-credential' });
    expect(secondReceived).toHaveBeenCalledOnce();

    const third = TestBed.createComponent(GoogleAuthButton);
    third.detectChanges();
    await third.whenStable();
    await vi.waitFor(() => expect(renderButton).toHaveBeenCalledTimes(3));
    expect(initialize).toHaveBeenCalledOnce();
    expect(renderButton).toHaveBeenCalledTimes(3);
  });

  it('reports a Google script loading failure', async () => {
    window.google = undefined;
    getGoogleConfig.mockResolvedValue({ clientId: 'public-client-id' });
    const fixture = TestBed.createComponent(GoogleAuthButton);
    fixture.detectChanges();

    await vi.waitFor(() =>
      expect(
        document.querySelector('script[src="https://accounts.google.com/gsi/client"]')
      ).toBeTruthy()
    );
    document
      .querySelector('script[src="https://accounts.google.com/gsi/client"]')
      ?.dispatchEvent(new Event('error'));
    await vi.waitFor(() => expect(logger.error).toHaveBeenCalledOnce());
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();

    fixture.destroy();
    const retry = TestBed.createComponent(GoogleAuthButton);
    retry.detectChanges();
    await vi.waitFor(() =>
      expect(
        document.querySelector('script[src="https://accounts.google.com/gsi/client"]')
      ).toBeTruthy()
    );
    window.google = { accounts: { id: { initialize, renderButton } } };
    document
      .querySelector('script[src="https://accounts.google.com/gsi/client"]')
      ?.dispatchEvent(new Event('load'));
    await vi.waitFor(() => expect(initialize).toHaveBeenCalledOnce());
    document.querySelector('script[src="https://accounts.google.com/gsi/client"]')?.remove();
  });
});
