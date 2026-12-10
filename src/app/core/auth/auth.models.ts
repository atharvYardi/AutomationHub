export type AppRole = 'Admin' | 'Manager' | 'User' | 'ReadOnly';

export type { AuthMode } from './auth.config';

export type BlockReason =
  | 'not-configured'
  | 'sign-in-failed'
  | 'invalid-token'
  | 'personal-account'
  | 'wrong-tenant'
  | 'external-user'
  | 'domain-not-allowed'
  | 'no-role';

export interface DirectoryGroup {
  id: string;
  /** Display name when it could be read from Microsoft Graph, otherwise null (id-only from the token). */
  name: string | null;
}

export interface ManagerInfo {
  displayName: string;
  email: string | null;
  jobTitle: string | null;
}

/** Everything the app knows about the signed-in user. Built once per sign-in in AuthService. */
export interface AuthSession {
  mode: 'entra' | 'demo';
  displayName: string;
  email: string;
  /** User principal name (login). */
  username: string;
  department: string | null;
  jobTitle: string | null;
  manager: ManagerInfo | null;
  /** data: URL of the Graph profile photo, or null. */
  photoUrl: string | null;
  objectId: string;
  tenantId: string;
  userType: string | null;
  /** Every application role granted through group membership. */
  roles: AppRole[];
  /** Highest-privilege role in `roles`. */
  role: AppRole;
  groups: DirectoryGroup[];
  signedInAt: Date;
  previousSignInAt: Date | null;
  tokenExpiresAt: Date | null;
}

export const BLOCK_MESSAGES: Record<BlockReason, { title: string; message: string }> = {
  'not-configured': {
    title: 'Sign-in is not configured',
    message:
      'Microsoft Entra ID has not been configured for this deployment. An administrator must set the client ID and tenant ID in auth.config.ts.',
  },
  'sign-in-failed': {
    title: 'Sign-in failed',
    message: 'Microsoft could not complete the sign-in. Try again, or contact the Automation Hub administrators if this keeps happening.',
  },
  'invalid-token': {
    title: 'Sign-in could not be verified',
    message: 'The identity token returned by Microsoft did not pass validation (audience, issuer or expiry). Sign in again.',
  },
  'personal-account': {
    title: 'Personal Microsoft accounts are not allowed',
    message: 'Automation Hub is only available with your corporate Microsoft account. Sign out and sign in with your work account.',
  },
  'wrong-tenant': {
    title: 'This account is not part of the company directory',
    message:
      'Only users from the approved company tenant can use Automation Hub. Personal accounts and accounts from other organisations are blocked.',
  },
  'external-user': {
    title: 'External (guest) users are not allowed',
    message: 'Guest accounts cannot access Automation Hub. Use your company employee account.',
  },
  'domain-not-allowed': {
    title: 'E-mail domain not allowed',
    message: 'Your e-mail domain is not on the approved company domain list.',
  },
  'no-role': {
    title: 'You have not been given access yet',
    message:
      'Your account is not a member of any AutomationHub group (Admin, Manager, User or ReadOnly). Ask your administrator to add you to one.',
  },
};
