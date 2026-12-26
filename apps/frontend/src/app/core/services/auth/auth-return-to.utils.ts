import { Router } from '@angular/router';

export function readReturnToUrl(router: Router, fallback: string = '/'): string {
  const urlTree = router.parseUrl(router.url);
  const raw = urlTree.queryParams['returnTo'];
  if (typeof raw !== 'string' || !raw.startsWith('/')) {
    return fallback;
  }
  return raw;
}
