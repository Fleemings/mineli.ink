import { vi } from 'vitest';

import { trapDialogFocus } from './dialog-focus-trap.util';

function createDialogFixture(): {
  dialog: HTMLElement;
  first: HTMLButtonElement;
  second: HTMLButtonElement;
} {
  const dialog = document.createElement('div');
  const first = document.createElement('button');
  const second = document.createElement('button');
  dialog.append(first, second);
  document.body.append(dialog);
  return { dialog, first, second };
}

describe('trapDialogFocus', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('moves focus to the last element on Shift+Tab from the first element', () => {
    const { dialog, first, second } = createDialogFixture();
    first.focus();

    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true });
    const preventDefaultSpy = vi.spyOn(event, 'preventDefault');
    trapDialogFocus(event, dialog, document);

    expect(preventDefaultSpy).toHaveBeenCalled();
    expect(document.activeElement).toBe(second);
  });

  it('moves focus to the first element on Tab from the last element', () => {
    const { dialog, first, second } = createDialogFixture();
    second.focus();

    const event = new KeyboardEvent('keydown', { key: 'Tab' });
    const preventDefaultSpy = vi.spyOn(event, 'preventDefault');
    trapDialogFocus(event, dialog, document);

    expect(preventDefaultSpy).toHaveBeenCalled();
    expect(document.activeElement).toBe(first);
  });

  it('does nothing when there are no focusable elements', () => {
    const dialog = document.createElement('div');
    document.body.append(dialog);
    const event = new KeyboardEvent('keydown', { key: 'Tab' });
    const preventDefaultSpy = vi.spyOn(event, 'preventDefault');

    trapDialogFocus(event, dialog, document);

    expect(preventDefaultSpy).not.toHaveBeenCalled();
  });
});
