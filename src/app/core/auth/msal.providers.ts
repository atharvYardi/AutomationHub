import { Provider } from '@angular/core';
import { MSAL_INSTANCE, MsalBroadcastService, MsalService } from '@azure/msal-angular';
import { BrowserCacheLocation, Configuration, LogLevel, PublicClientApplication } from '@azure/msal-browser';

import { AUTH_CONFIG, resolveAuthMode } from './auth.config';

/** Scopes requested at sign-in. User.Read is what lets us call Microsoft Graph /me. */
export const LOGIN_SCOPES = ['openid', 'profile', 'email', 'User.Read'];

export function buildMsalConfiguration(): Configuration {
  const origin = window.location.origin;
  return {
    auth: {
      clientId: AUTH_CONFIG.clientId,
      // Single-tenant authority: Microsoft itself rejects personal accounts and other organisations.
      authority: `https://login.microsoftonline.com/${AUTH_CONFIG.tenantId}`,
      redirectUri: origin,
      postLogoutRedirectUri: `${origin}/signed-out`,
      // We restore the page ourselves (AuthService) so the sign-in result is never lost to a second redirect.
      navigateToLoginRequestUrl: false,
    },
    cache: {
      // localStorage = one sign-in shared by every tab of the app; sessionStorage would re-authenticate per tab.
      cacheLocation: BrowserCacheLocation.LocalStorage,
    },
    system: {
      loggerOptions: {
        piiLoggingEnabled: false,
        logLevel: LogLevel.Warning,
        loggerCallback: (level, message, containsPii) => {
          if (containsPii) return;
          if (level === LogLevel.Error) console.error('[MSAL]', message);
          else if (level === LogLevel.Warning) console.warn('[MSAL]', message);
        },
      },
    },
  };
}

/** MSAL is only wired up when real tenant / client ids are configured (see auth.config.ts). */
export function provideMsal(): Provider[] {
  if (resolveAuthMode() !== 'entra') return [];
  return [
    { provide: MSAL_INSTANCE, useFactory: () => new PublicClientApplication(buildMsalConfiguration()) },
    MsalService,
    MsalBroadcastService,
  ];
}
