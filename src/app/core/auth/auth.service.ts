import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { MsalBroadcastService, MsalService } from '@azure/msal-angular';
import { AccountInfo, AuthenticationResult, EventType, InteractionRequiredAuthError } from '@azure/msal-browser';
import { filter, firstValueFrom } from 'rxjs';

import { readJson, writeJson } from '../services/storage';
import { TokenClaims, claim, claimList, evaluateIdentity, highestRole, mapGroupsToRoles, validateTokenClaims } from './access-policy';
import { AuditActor, AuditService } from './audit.service';
import { AUTH_CONFIG, resolveAuthMode } from './auth.config';
import { AppRole, AuthSession, BLOCK_MESSAGES, BlockReason, DirectoryGroup, ManagerInfo } from './auth.models';
import { GraphService, GraphUser } from './graph.service';
import { LOGIN_SCOPES } from './msal.providers';
import { AUDIT_VIEW_ALL_ROLES, DEFAULT_TOOL_ROLES } from './rbac.config';
import { SessionTimeoutService } from './session-timeout.service';

const GRAPH_SCOPES = ['User.Read'];
/** Needs admin consent. If it is not granted we fall back to the "groups" claim in the ID token. */
const GROUP_SCOPES = ['GroupMember.Read.All'];

const RETURN_KEY = 'ah.auth.returnUrl';
const SIGNED_OUT_KEY = 'ah.auth.signedOutReason';
const SIGN_INS_KEY = 'ah.auth.signIns';

export type AuthState = 'initializing' | 'anonymous' | 'authenticated' | 'blocked';
export type SignedOutReason = 'user' | 'timeout' | 'expired' | 'other-tab';
type EndReason = Exclude<SignedOutReason, 'user'>;

interface SignInRecord {
  current: string;
  previous: string | null;
}

/** A promise that never settles: used while the browser is being redirected to Microsoft so nothing renders. */
function neverResolves<T>(): Promise<T> {
  return new Promise<T>(() => undefined);
}

/**
 * Microsoft Entra ID single sign-on.
 *
 * Flow: APP_INITIALIZER -> initialize() (MSAL start + redirect result) -> route guard -> ensureSession()
 *  - cached / SSO account found  -> profile + groups from Microsoft Graph -> policy check -> session
 *  - nothing found               -> redirect to Microsoft (completes silently if the browser already has the
 *                                   company session, e.g. Edge signed in with the work account)
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly graph = inject(GraphService);
  private readonly msal = inject(MsalService, { optional: true });
  private readonly broadcast = inject(MsalBroadcastService, { optional: true });

  readonly mode = resolveAuthMode();

  private readonly _state = signal<AuthState>('initializing');
  private readonly _session = signal<AuthSession | null>(null);
  private readonly _blockReason = signal<BlockReason | null>(null);
  private readonly _signInDetail = signal<string | null>(null);

  readonly state = this._state.asReadonly();
  readonly session = this._session.asReadonly();
  readonly blockReason = this._blockReason.asReadonly();
  /** Technical detail of a failed sign-in (shown on the blocked page). */
  readonly signInDetail = this._signInDetail.asReadonly();

  readonly isAuthenticated = computed(() => this._state() === 'authenticated');
  readonly roles = computed(() => this._session()?.roles ?? []);
  readonly role = computed(() => this._session()?.role ?? null);
  /** Admins and managers see everybody's activity; everyone else only their own. */
  readonly canViewAllActivity = computed(() => this.hasAnyRole(AUDIT_VIEW_ALL_ROLES));

  private sessionLoad: Promise<'ok' | 'blocked'> | undefined;
  private freshLogin = false;
  private returnUrl: string | null = null;
  private signingOut = false;

  private get audit(): AuditService {
    // Resolved lazily: AuditService -> ActivityService -> UserService -> AuthService would otherwise be circular.
    return this.injector.get(AuditService);
  }

  // ---------------------------------------------------------------------------------------------- lifecycle

  /** APP_INITIALIZER. Never throws; problems end up as a "blocked" state shown on /blocked. */
  async initialize(): Promise<void> {
    if (this.mode === 'demo') {
      this.startDemo();
      return;
    }
    if (this.mode === 'unconfigured') {
      this.block('not-configured');
      return;
    }

    const msal = this.requireMsal();
    try {
      await firstValueFrom(msal.initialize());
      msal.instance.enableAccountStorageEvents();
      this.watchForRemoteSignOut();

      const result = await msal.instance.handleRedirectPromise();
      if (result?.account) {
        msal.instance.setActiveAccount(result.account);
        this.freshLogin = true;
        this.returnUrl = this.takeStored(RETURN_KEY);
      } else if (!msal.instance.getActiveAccount()) {
        const known = msal.instance.getAllAccounts().find((a) => a.tenantId?.toLowerCase() === AUTH_CONFIG.tenantId.toLowerCase());
        if (known) msal.instance.setActiveAccount(known);
      }
      this._state.set('anonymous');
    } catch (error) {
      this.onSignInError(error);
    }
  }

  /**
   * Used by the route guards. Resolves 'ok' once a verified, authorised session exists.
   * Without an account it starts the Microsoft sign-in redirect (the promise then never settles).
   */
  async ensureSession(returnUrl: string): Promise<'ok' | 'blocked'> {
    if (this._state() === 'authenticated') return 'ok';
    if (this._state() === 'blocked') return 'blocked';
    if (this.mode !== 'entra') return 'blocked';

    const account = this.requireMsal().instance.getActiveAccount();
    if (!account) {
      await this.login(returnUrl); // only returns when the redirect could not even start
      return 'blocked';
    }
    return (this.sessionLoad ??= this.buildSession(account));
  }

  /** Redirects to Microsoft sign-in. Completes silently when the browser already holds the company session. */
  async login(returnUrl: string = this.router.url): Promise<void> {
    if (this.mode !== 'entra') {
      await this.router.navigateByUrl(this.safeUrl(returnUrl));
      return;
    }
    this.rememberReturnUrl(returnUrl);
    this.signingOut = false;
    try {
      await firstValueFrom(
        this.requireMsal().loginRedirect({
          scopes: LOGIN_SCOPES,
          extraQueryParameters: AUTH_CONFIG.domainHint ? { domain_hint: AUTH_CONFIG.domainHint } : undefined,
        }),
      );
      await neverResolves<void>();
    } catch (error) {
      this.onSignInError(error);
    }
  }

  /** User clicked "Sign out": local sign-out + Microsoft sign-out. */
  async logout(): Promise<void> {
    if (this.mode === 'demo') {
      this.snackBar.open('Demo mode: Microsoft Entra ID is not configured, so there is no session to sign out of.', 'OK', {
        duration: 5000,
      });
      return;
    }
    if (this.signingOut) return;
    this.signingOut = true;

    if (this._session()) this.audit.logout('user');
    this.stopSessionTimers();
    sessionStorage.setItem(SIGNED_OUT_KEY, 'user' satisfies SignedOutReason);

    if (this.mode !== 'entra') {
      await this.finishLocalSignOut();
      return;
    }
    const msal = this.requireMsal();
    const account = msal.instance.getActiveAccount() ?? undefined;
    const loginHint = account?.idTokenClaims ? claim(account.idTokenClaims as TokenClaims, 'login_hint') : null;
    try {
      await firstValueFrom(msal.logoutRedirect({ account, logoutHint: loginHint ?? undefined }));
      await neverResolves<void>();
    } catch (error) {
      this.audit.error(`Sign-out redirect failed: ${error instanceof Error ? error.message : String(error)}`);
      await this.finishLocalSignOut();
    }
  }

  /**
   * Ends the app session without signing the user out of Microsoft (idle timeout, expired token, signed out in
   * another tab). Signing out of Microsoft here would also sign them out of Outlook / Teams in the same browser.
   */
  async endSession(reason: EndReason): Promise<void> {
    if (this.signingOut || this.mode === 'demo') return;
    this.signingOut = true;

    if (this._session()) {
      const text = { timeout: 'inactivity timeout', expired: 'session expired', 'other-tab': 'signed out in another tab' }[reason];
      this.audit.logout(text);
    }
    this.stopSessionTimers();
    sessionStorage.setItem(SIGNED_OUT_KEY, reason);

    if (this.msal && reason !== 'other-tab') {
      try {
        await this.msal.instance.logoutRedirect({
          account: this.msal.instance.getActiveAccount() ?? undefined,
          onRedirectNavigate: () => false, // clear the local MSAL cache only
        });
      } catch {
        /* cache is cleared best-effort */
      }
    }
    await this.finishLocalSignOut();
  }

  /** Silent token refresh (called periodically by SessionTimeoutService). Throws when interaction would be needed. */
  async refreshSession(): Promise<void> {
    if (this.mode !== 'entra') return;
    const account = this.requireMsal().instance.getActiveAccount();
    if (!account) throw new Error('No active Microsoft account.');

    const result = await this.acquireToken(GRAPH_SCOPES, account, false);
    const issue = validateTokenClaims((result.idTokenClaims ?? {}) as TokenClaims, AUTH_CONFIG);
    if (issue) throw new Error(`ID token no longer valid: ${issue}`);

    const session = this._session();
    if (session && result.expiresOn) this._session.set({ ...session, tokenExpiresAt: result.expiresOn });
  }

  /** Access token for a protected API (used by the HTTP interceptor). Throws InteractionRequiredAuthError if needed. */
  async getAccessToken(scopes: string[]): Promise<string> {
    const account = this.requireMsal().instance.getActiveAccount();
    if (!account) throw new Error('No active Microsoft account.');
    return (await this.acquireToken(scopes, account, false)).accessToken;
  }

  // ---------------------------------------------------------------------------------------------- authorisation

  hasAnyRole(allowed: readonly AppRole[]): boolean {
    const mine = this._session()?.roles ?? [];
    return allowed.some((r) => mine.includes(r));
  }

  canAccessTool(tool: { allowedRoles?: readonly AppRole[] }): boolean {
    return this.hasAnyRole(tool.allowedRoles ?? DEFAULT_TOOL_ROLES);
  }

  /** The page to open after a sign-in redirect (consumed once). */
  takeReturnUrl(): string | null {
    const url = this.returnUrl;
    this.returnUrl = null;
    return url ? this.safeUrl(url) : null;
  }

  takeSignedOutReason(): SignedOutReason {
    const stored = this.takeStored(SIGNED_OUT_KEY);
    return stored === 'timeout' || stored === 'expired' || stored === 'other-tab' ? stored : 'user';
  }

  // ---------------------------------------------------------------------------------------------- session building

  private startDemo(): void {
    console.info(
      '[Automation Hub] Microsoft Entra ID is not configured - running in DEMO mode with a mock Admin user. ' +
        'Set clientId / tenantId in src/app/core/auth/auth.config.ts to enable real sign-in.',
    );
    this._session.set({
      mode: 'demo',
      displayName: 'Alex Morgan',
      email: 'alex.morgan@company.com',
      username: 'alex.morgan@company.com',
      department: 'Cloud Support',
      jobTitle: 'Cloud Support Engineer',
      manager: { displayName: 'Jordan Lee', email: 'jordan.lee@company.com', jobTitle: 'Support Manager' },
      photoUrl: null,
      objectId: 'demo-user-0001',
      tenantId: 'demo-tenant',
      userType: 'Member',
      roles: ['Admin'],
      role: 'Admin',
      groups: [{ id: 'demo-group-admin', name: 'AutomationHub_Admin' }],
      signedInAt: new Date(),
      previousSignInAt: null,
      tokenExpiresAt: null,
    });
    this._state.set('authenticated');
  }

  private async buildSession(account: AccountInfo): Promise<'ok' | 'blocked'> {
    const claims = (account.idTokenClaims ?? {}) as TokenClaims;
    const actor: AuditActor = { name: account.name || account.username, id: account.localAccountId };

    // 1) Token checks before any Graph call.
    const tokenIssue = validateTokenClaims(claims, AUTH_CONFIG);
    if (tokenIssue) return this.block(tokenIssue, actor);

    // 2) Access token for Microsoft Graph (silent refresh; redirects to Microsoft if interaction is required).
    let graphToken: AuthenticationResult | null = null;
    try {
      graphToken = await this.acquireToken(GRAPH_SCOPES, account, true);
    } catch (error) {
      this.audit.error(`Could not acquire a Microsoft Graph token: ${error instanceof Error ? error.message : String(error)}`, actor);
    }

    // 3) Profile, manager, photo, groups.
    const token = graphToken?.accessToken ?? null;
    const [me, manager, photo, graphGroups] = await Promise.all([
      token ? this.safe('profile', () => this.graph.getMe(token), actor) : null,
      token ? this.safe('manager', () => this.graph.getManager(token), actor, [404]) : null,
      token ? this.safe('photo', () => this.graph.getPhoto(token), actor, [404]) : null,
      this.loadGroups(account, actor),
    ]);

    const claimGroups: DirectoryGroup[] = claimList(claims, 'groups').map((id) => ({ id, name: null }));
    const groups = graphGroups ?? claimGroups;
    const roles = mapGroupsToRoles(groups);

    // 4) Identity policy (guests, company domain) and role requirement.
    const username = me?.userPrincipalName ?? claim(claims, 'preferred_username') ?? account.username;
    const email = me?.mail ?? claim(claims, 'email') ?? username;
    const identityIssue = evaluateIdentity({
      username,
      email,
      userType: me?.userType ?? (claim(claims, 'acct') === '1' ? 'Guest' : null),
      allowedDomains: AUTH_CONFIG.allowedDomains,
    });
    if (identityIssue) return this.block(identityIssue, actor);

    const role = highestRole(roles);
    if (!role) return this.block('no-role', actor);

    // 5) Session.
    const objectId = me?.id ?? claim(claims, 'oid') ?? account.localAccountId;
    const times = this.recordSignIn(objectId);
    const session: AuthSession = {
      mode: 'entra',
      displayName: me?.displayName ?? account.name ?? username,
      email,
      username,
      department: me?.department ?? null,
      jobTitle: me?.jobTitle ?? null,
      manager: this.cleanManager(manager),
      photoUrl: photo,
      objectId,
      tenantId: claim(claims, 'tid') ?? account.tenantId,
      userType: this.userTypeOf(me),
      roles,
      role,
      groups,
      signedInAt: times.current,
      previousSignInAt: times.previous,
      tokenExpiresAt: graphToken?.expiresOn ?? null,
    };
    this._session.set(session);
    this._state.set('authenticated');

    if (this.freshLogin) {
      this.audit.login('Microsoft Entra ID');
      this.freshLogin = false;
    }
    this.injector.get(SessionTimeoutService).start();
    return 'ok';
  }

  /** Group membership from Graph (display names). Null when GroupMember.Read.All has not been consented. */
  private async loadGroups(account: AccountInfo, actor: AuditActor): Promise<DirectoryGroup[] | null> {
    let result: AuthenticationResult;
    try {
      result = await this.acquireToken(GROUP_SCOPES, account, false);
    } catch {
      return null; // not consented -> fall back to the "groups" claim (object ids)
    }
    return this.safe('groups', () => this.graph.getGroups(result.accessToken), actor);
  }

  private async acquireToken(scopes: string[], account: AccountInfo, interactive: boolean): Promise<AuthenticationResult> {
    const msal = this.requireMsal();
    try {
      return await firstValueFrom(msal.acquireTokenSilent({ scopes, account }));
    } catch (error) {
      if (interactive && error instanceof InteractionRequiredAuthError) {
        this.rememberReturnUrl(this.router.url);
        await firstValueFrom(msal.acquireTokenRedirect({ scopes, account }));
        return neverResolves<AuthenticationResult>();
      }
      throw error;
    }
  }

  private async safe<T>(label: string, work: () => Promise<T>, actor: AuditActor, quietStatuses: number[] = []): Promise<T | null> {
    try {
      return await work();
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      if (!quietStatuses.includes(status)) {
        this.audit.error(`Microsoft Graph ${label} request failed${status ? ` (HTTP ${status})` : ''}`, actor);
      }
      return null;
    }
  }

  private cleanManager(manager: ManagerInfo | null): ManagerInfo | null {
    return manager && manager.displayName ? manager : null;
  }

  private userTypeOf(me: GraphUser | null): string | null {
    return me?.userType ?? null;
  }

  // ---------------------------------------------------------------------------------------------- failure handling

  private block(reason: BlockReason, actor?: AuditActor): 'blocked' {
    this._blockReason.set(reason);
    this._state.set('blocked');
    this._session.set(null);
    if (reason !== 'not-configured') {
      this.audit.permissionDenied(`Access blocked: ${BLOCK_MESSAGES[reason].title}`, actor ?? { name: 'Unknown user' });
    }
    return 'blocked';
  }

  private onSignInError(error: unknown): void {
    const text = error instanceof Error ? error.message : String(error);
    // AADSTS50020 / 90072 / 50034: the account (personal or from another organisation) is not in this tenant.
    const reason: BlockReason = /AADSTS(50020|90072|50034)/.test(text) ? 'wrong-tenant' : 'sign-in-failed';
    this._signInDetail.set(text.split('\n')[0].slice(0, 300));
    this._blockReason.set(reason);
    this._state.set('blocked');
    this.audit.error(`Sign-in failed: ${text.split('\n')[0]}`, { name: 'Unknown user' });
  }

  private watchForRemoteSignOut(): void {
    // Another tab signed out (or the account was removed): leave this one too.
    this.broadcast?.msalSubject$.pipe(filter((m) => m.eventType === EventType.ACCOUNT_REMOVED)).subscribe(() => {
      if (this._state() === 'authenticated' && !this.signingOut) void this.endSession('other-tab');
    });
  }

  private async finishLocalSignOut(): Promise<void> {
    this._session.set(null);
    this._state.set('anonymous');
    this.sessionLoad = undefined;
    this.signingOut = false;
    await this.router.navigateByUrl('/signed-out');
  }

  private stopSessionTimers(): void {
    this.injector.get(SessionTimeoutService).stop();
  }

  // ---------------------------------------------------------------------------------------------- helpers

  private requireMsal(): MsalService {
    if (!this.msal) throw new Error('MSAL is not available: Microsoft Entra ID is not configured.');
    return this.msal;
  }

  private recordSignIn(objectId: string): { current: Date; previous: Date | null } {
    const all = readJson<Record<string, SignInRecord>>(SIGN_INS_KEY, {});
    const existing = all[objectId];
    if (this.freshLogin || !existing) {
      const now = new Date().toISOString();
      all[objectId] = { current: now, previous: existing?.current ?? null };
      writeJson(SIGN_INS_KEY, all);
      return { current: new Date(now), previous: existing ? new Date(existing.current) : null };
    }
    return { current: new Date(existing.current), previous: existing.previous ? new Date(existing.previous) : null };
  }

  private rememberReturnUrl(url: string): void {
    sessionStorage.setItem(RETURN_KEY, this.safeUrl(url));
  }

  private takeStored(key: string): string | null {
    const value = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return value;
  }

  /** Same-origin, in-app paths only (prevents open redirects through the stored return URL). */
  private safeUrl(url: string | null): string {
    if (!url || !url.startsWith('/') || url.startsWith('//') || /^\/(signed-out|blocked)(\/|\?|$)/.test(url)) return '/dashboard';
    return url;
  }
}
