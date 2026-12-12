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
  const focusable = Array.from(dialogEl.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) =>
      element.tabIndex >= 0 && !element.closest('[hidden], [inert], [aria-hidden="true"]')
  );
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

export function handleDialogKeydown(
  event: KeyboardEvent,
  dialogEl: HTMLElement,
  doc: Document,
  dismiss: () => void
): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    dismiss();
  } else if (event.key === 'Tab') {
    trapDialogFocus(event, dialogEl, doc);
  }
}

export function closeDialogElement(
  dialogEl: HTMLDialogElement | undefined,
  onFallbackClose?: () => void
): void {
  if (!dialogEl?.open) {
    return;
  }

  if (typeof dialogEl.close === 'function') {
    dialogEl.close();
  } else {
    dialogEl.removeAttribute('open');
    onFallbackClose?.();
  }
}

export function restoreDialogFocus(
  doc: Document,
  isBrowser: boolean,
  previouslyFocusedElement: HTMLElement | null
): void {
  if (isBrowser) {
    doc.body.style.overflow = '';
  }
  previouslyFocusedElement?.focus();
}
