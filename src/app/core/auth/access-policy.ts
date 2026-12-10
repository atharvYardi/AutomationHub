import { MICROSOFT_PERSONAL_TENANT_ID } from './auth.config';
import { AppRole, BlockReason, DirectoryGroup } from './auth.models';
import { ROLE_GROUPS, ROLE_PRECEDENCE } from './rbac.config';

/**
 * Pure authorization rules (no Angular, no network) so they are easy to unit-test.
 * AuthService feeds them with the validated token claims and the Microsoft Graph profile.
 */
export type TokenClaims = Record<string, unknown>;

export function claim(claims: TokenClaims, key: string): string | null {
  const value = claims[key];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

export function claimList(claims: TokenClaims, key: string): string[] {
  const value = claims[key];
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

const CLOCK_SKEW_SECONDS = 120;

/** Extra checks on top of MSAL's own signature / nonce validation of the ID token. */
export function validateTokenClaims(
  claims: TokenClaims,
  expected: { clientId: string; tenantId: string },
  nowMs: number = Date.now(),
): BlockReason | null {
  const tid = claim(claims, 'tid');
  const idp = claim(claims, 'idp') ?? '';

  if (tid?.toLowerCase() === MICROSOFT_PERSONAL_TENANT_ID || idp.includes('live.com') || idp.includes('microsoftaccount')) {
    return 'personal-account';
  }
  if (!tid || tid.toLowerCase() !== expected.tenantId.toLowerCase()) return 'wrong-tenant';

  const aud = claim(claims, 'aud');
  if (aud?.toLowerCase() !== expected.clientId.toLowerCase()) return 'invalid-token';

  const iss = claim(claims, 'iss') ?? '';
  if (!iss.toLowerCase().includes(`/${expected.tenantId.toLowerCase()}/`)) return 'invalid-token';

  const exp = claims['exp'];
  if (typeof exp !== 'number' || exp * 1000 < nowMs - CLOCK_SKEW_SECONDS * 1000) return 'invalid-token';

  return null;
}

/** Guest / external users and e-mail domain allow-list. */
export function evaluateIdentity(input: {
  username: string;
  email: string;
  userType: string | null;
  allowedDomains: string[];
}): BlockReason | null {
  if (input.userType?.toLowerCase() === 'guest' || input.username.includes('#EXT#') || input.email.includes('#EXT#')) {
    return 'external-user';
  }

  const domains = input.allowedDomains.map((d) => d.trim().toLowerCase().replace(/^@/, '')).filter(Boolean);
  const domainOf = (address: string): string => address.split('@').pop()?.toLowerCase() ?? '';
  const matches = (address: string): boolean => domains.includes(domainOf(address));

  // Both the sign-in name and the mailbox must belong to an approved domain.
  if (!matches(input.username) || !matches(input.email)) return 'domain-not-allowed';
  return null;
}

/** Entra groups -> application roles (by display name or object id). */
export function mapGroupsToRoles(groups: DirectoryGroup[], mapping = ROLE_GROUPS): AppRole[] {
  const roles = new Set<AppRole>();
  for (const role of ROLE_PRECEDENCE) {
    const rule = mapping[role];
    const names = rule.names.map((n) => n.toLowerCase());
    const ids = rule.objectIds.map((i) => i.toLowerCase());
    if (groups.some((g) => ids.includes(g.id.toLowerCase()) || (g.name !== null && names.includes(g.name.toLowerCase())))) {
      roles.add(role);
    }
  }
  return ROLE_PRECEDENCE.filter((r) => roles.has(r));
}

export function highestRole(roles: readonly AppRole[]): AppRole | null {
  return ROLE_PRECEDENCE.find((r) => roles.includes(r)) ?? null;
}
