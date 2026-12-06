const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(', ');

/**
 * Keeps Tab/Shift+Tab focus cycling within a dialog element, wrapping from the last
 * focusable element back to the first (and vice-versa). Shared by every native
 * `<dialog>`-based modal in the app (confirmation modal, lightbox, request modal) so
 * the focus-trap algorithm is implemented once.
 */
export function trapDialogFocus(event: KeyboardEvent, dialogEl: HTMLElement, doc: Document): void {
  const focusable = Array.from(dialogEl.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  if (focusable.length === 0) {
    return;
  }

  const first = focusable[0];
  const last = focusable.at(-1);
  if (!last) {
    return;
  }
  const active = doc.activeElement;

  if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}
