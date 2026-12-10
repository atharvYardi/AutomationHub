import { evaluateIdentity, highestRole, mapGroupsToRoles, validateTokenClaims } from './access-policy';
import { MICROSOFT_PERSONAL_TENANT_ID } from './auth.config';

const TENANT = '11111111-2222-3333-4444-555555555555';
const CLIENT = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const NOW = Date.UTC(2026, 11, 2, 10, 0, 0);

function claims(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    tid: TENANT,
    aud: CLIENT,
    iss: `https://login.microsoftonline.com/${TENANT}/v2.0`,
    exp: NOW / 1000 + 3600,
    ...overrides,
  };
}

describe('validateTokenClaims', () => {
  const expected = { clientId: CLIENT, tenantId: TENANT };

  it('accepts a token for the approved tenant and this app', () => {
    expect(validateTokenClaims(claims(), expected, NOW)).toBeNull();
  });

  it('blocks personal Microsoft accounts', () => {
    expect(validateTokenClaims(claims({ tid: MICROSOFT_PERSONAL_TENANT_ID }), expected, NOW)).toBe('personal-account');
    expect(validateTokenClaims(claims({ idp: 'live.com' }), expected, NOW)).toBe('personal-account');
  });

  it('blocks other tenants', () => {
    expect(validateTokenClaims(claims({ tid: '99999999-2222-3333-4444-555555555555' }), expected, NOW)).toBe('wrong-tenant');
    expect(validateTokenClaims(claims({ tid: undefined }), expected, NOW)).toBe('wrong-tenant');
  });

  it('rejects a token issued for another application', () => {
    expect(validateTokenClaims(claims({ aud: 'someone-else' }), expected, NOW)).toBe('invalid-token');
  });

  it('rejects a token from a different issuer', () => {
    expect(validateTokenClaims(claims({ iss: 'https://evil.example/' }), expected, NOW)).toBe('invalid-token');
  });

  it('rejects an expired token but tolerates small clock skew', () => {
    expect(validateTokenClaims(claims({ exp: NOW / 1000 - 3600 }), expected, NOW)).toBe('invalid-token');
    expect(validateTokenClaims(claims({ exp: NOW / 1000 - 30 }), expected, NOW)).toBeNull();
  });
});

describe('evaluateIdentity', () => {
  const base = { username: 'jane@company.com', email: 'jane@company.com', userType: 'Member', allowedDomains: ['company.com'] };

  it('allows company members', () => {
    expect(evaluateIdentity(base)).toBeNull();
  });

  it('blocks guests by userType and by #EXT# in the UPN', () => {
    expect(evaluateIdentity({ ...base, userType: 'Guest' })).toBe('external-user');
    expect(evaluateIdentity({ ...base, username: 'jane_partner.com#EXT#@company.onmicrosoft.com' })).toBe('external-user');
  });

  it('blocks other domains, comparing case-insensitively', () => {
    expect(evaluateIdentity({ ...base, email: 'jane@gmail.com' })).toBe('domain-not-allowed');
    expect(evaluateIdentity({ ...base, username: 'jane@evilcompany.com', email: 'jane@evilcompany.com' })).toBe('domain-not-allowed');
    expect(evaluateIdentity({ ...base, username: 'Jane@COMPANY.com', email: 'Jane@Company.COM' })).toBeNull();
  });

  it('blocks everyone when no domain is configured (fail closed)', () => {
    expect(evaluateIdentity({ ...base, allowedDomains: [] })).toBe('domain-not-allowed');
  });
});

describe('mapGroupsToRoles', () => {
  it('maps group display names to roles, case-insensitively, highest first', () => {
    const roles = mapGroupsToRoles([
      { id: '1', name: 'automationhub_user' },
      { id: '2', name: 'AutomationHub_Admin' },
      { id: '3', name: 'Some Other Group' },
    ]);
    expect(roles).toEqual(['Admin', 'User']);
    expect(highestRole(roles)).toBe('Admin');
  });

  it('maps by object id when names are unknown (groups claim)', () => {
    const mapping = {
      Admin: { names: [], objectIds: [] },
      Manager: { names: [], objectIds: ['ABC-123'] },
      User: { names: [], objectIds: [] },
      ReadOnly: { names: [], objectIds: [] },
    };
    expect(mapGroupsToRoles([{ id: 'abc-123', name: null }], mapping)).toEqual(['Manager']);
  });

  it('grants nothing when no group matches', () => {
    expect(mapGroupsToRoles([{ id: 'x', name: 'Everyone' }])).toEqual([]);
    expect(highestRole([])).toBeNull();
  });
});
