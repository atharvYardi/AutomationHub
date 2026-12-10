import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injector, inject } from '@angular/core';
import { InteractionRequiredAuthError } from '@azure/msal-browser';
import { catchError, from, switchMap, throwError } from 'rxjs';

import { AuditService } from './audit.service';
import { AUTH_CONFIG } from './auth.config';
import { AuthService } from './auth.service';

/**
 * Adds the Entra ID access token (JWT) to calls to the protected backend API only.
 * Graph calls attach their own token; mock JSON and any other URL are left untouched.
 *   401 -> the session is no longer valid: sign in again (silent when the Microsoft session is alive)
 *   403 -> permission failure: recorded in the audit log
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const base = AUTH_CONFIG.api.baseUrl.replace(/\/$/, '');
  if (!base || !req.url.startsWith(base)) return next(req);

  const auth = inject(AuthService);
  const injector = inject(Injector);

  return from(auth.getAccessToken(AUTH_CONFIG.api.scopes)).pipe(
    switchMap((token) => next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))),
    catchError((error: unknown) => {
      if (error instanceof InteractionRequiredAuthError) {
        void auth.endSession('expired');
      } else if (error instanceof HttpErrorResponse) {
        const audit = injector.get(AuditService);
        if (error.status === 401) void auth.login();
        else if (error.status === 403) audit.permissionDenied(`API denied ${req.method} ${req.url.replace(base, '')}`);
      }
      return throwError(() => error);
    }),
  );
};
