import { isDevMode } from '@angular/core';

/**
 * ===========================================================================
 *  MICROSOFT ENTRA ID (AZURE AD) CONFIGURATION  -  edit this file only
 * ===========================================================================
 *  1. Register a "Single-page application" in Entra ID (see docs/ENTRA_SETUP.md).
 *  2. Paste the Application (client) ID and Directory (tenant) ID below.
 *  3. Set the company e-mail domain(s) that may use the hub.
 *
 *  Until both IDs are real GUIDs the app does NOT talk to Microsoft:
 *    - `ng serve` / development builds  -> "demo mode" (mock Admin user, UI works as before)
 *    - production builds                -> sign-in is blocked ("not configured"), fail-closed
 */
export interface AuthConfig {
  /** Application (client) ID of the SPA app registration (provider 'entra'). */
  clientId: string;
  /** Directory (tenant) ID of YOUR company. Only this tenant is accepted. */
  tenantId: string;
  /** Only users whose e-mail / UPN ends with one of these domains are allowed. */
  allowedDomains: string[];
  /** Optional: skips the home-realm prompt, e.g. "company.com". */
  domainHint?: string;
  /** Optional protected backend API (ASP.NET Core + Microsoft.Identity.Web). Leave baseUrl empty if none. */
  api: {
    baseUrl: string;
    /** e.g. ['api://<api-client-id>/access_as_user'] */
    scopes: string[];
  };
  session: {
    /** Sign the user out after this many minutes without activity. */
    idleTimeoutMinutes: number;
    /** Show a "you are about to be signed out" warning this many minutes before. */
    warnBeforeMinutes: number;
    /** How often tokens are silently refreshed while the app is open. */
    refreshIntervalMinutes: number;
  };
}

export const AUTH_CONFIG: AuthConfig = {
  clientId: 'YOUR-APPLICATION-CLIENT-ID',
  tenantId: 'YOUR-DIRECTORY-TENANT-ID',
  allowedDomains: ['yardi.com'],
  domainHint: undefined,
  api: { baseUrl: '', scopes: [] },
  session: { idleTimeoutMinutes: 30, warnBeforeMinutes: 2, refreshIntervalMinutes: 5 },
};

/** Microsoft's fixed tenant id for personal accounts (outlook.com, hotmail.com, live.com ...). */
export const MICROSOFT_PERSONAL_TENANT_ID = '9188040d-6c67-4c5b-b112-36a304b66dad';

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AuthMode = 'entra' | 'demo' | 'unconfigured';

export function isAuthConfigured(config: AuthConfig = AUTH_CONFIG): boolean {
  return GUID.test(config.clientId) && GUID.test(config.tenantId);
}

/** entra = real SSO, demo = dev-only mock user, unconfigured = blocked. */
export function resolveAuthMode(config: AuthConfig = AUTH_CONFIG): AuthMode {
  if (isAuthConfigured(config)) return 'entra';
  return isDevMode() ? 'demo' : 'unconfigured';
}
