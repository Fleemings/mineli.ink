import { vi } from 'vitest';

import {
  closeDialogElement,
  handleDialogKeydown,
  restoreDialogFocus,
  trapDialogFocus
} from './dialog.utils';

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

  it('skips hidden arrows and inactive carousel images when wrapping focus', () => {
    const { dialog, first, second } = createDialogFixture();
    const inactive = document.createElement('button');
    inactive.tabIndex = -1;
    const hidden = document.createElement('button');
    hidden.hidden = true;
    const hiddenContainer = document.createElement('div');
    hiddenContainer.setAttribute('aria-hidden', 'true');
    hiddenContainer.append(document.createElement('button'));
    dialog.append(inactive, hidden, hiddenContainer);
    second.focus();
    trapDialogFocus(new KeyboardEvent('keydown', { key: 'Tab' }), dialog, document);
    expect(document.activeElement).toBe(first);
    trapDialogFocus(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true }), dialog, document);
    expect(document.activeElement).toBe(second);
  });
});

describe('handleDialogKeydown', () => {
  it('dismisses the dialog and prevents the default Escape behavior', () => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    const dismiss = vi.fn();

    handleDialogKeydown(event, document.createElement('dialog'), document, dismiss);

    expect(event.defaultPrevented).toBe(true);
    expect(dismiss).toHaveBeenCalledOnce();
  });
});

describe('closeDialogElement', () => {
  it('removes the open attribute and invokes the fallback callback', () => {
    const dialog = document.createElement('dialog');
    dialog.setAttribute('open', '');
    const onFallbackClose = vi.fn();

    closeDialogElement(dialog, onFallbackClose);

    expect(dialog.open).toBe(false);
    expect(onFallbackClose).toHaveBeenCalledOnce();
  });
});

describe('restoreDialogFocus', () => {
  it('restores focus and clears the browser scroll lock', () => {
    const button = document.createElement('button');
    document.body.append(button);
    document.body.style.overflow = 'hidden';

    restoreDialogFocus(document, true, button);

    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(button);
  });
});
