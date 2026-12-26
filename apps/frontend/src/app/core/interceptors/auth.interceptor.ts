import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.url !== environment.apiUrl && !req.url.startsWith(`${environment.apiUrl}/`)) {
    return next(req);
  }

  return next(req.clone({ withCredentials: true }));
};
