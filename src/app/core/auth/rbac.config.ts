import { AppRole } from './auth.models';

/** Highest privilege first. */
export const ROLE_PRECEDENCE: readonly AppRole[] = ['Admin', 'Manager', 'User', 'ReadOnly'];

export const ALL_ROLES: readonly AppRole[] = ROLE_PRECEDENCE;

/**
 * Entra ID group -> application role.
 * A group matches when its display name (case-insensitive, needs Graph GroupMember.Read.All)
 * OR its object id (works from the token "groups" claim, no extra consent) is listed.
 * Put the real object ids in `objectIds` if your tenant has not granted GroupMember.Read.All.
 */
export const ROLE_GROUPS: Record<AppRole, { names: string[]; objectIds: string[] }> = {
  Admin: { names: ['AutomationHub_Admin'], objectIds: [] },
  Manager: { names: ['AutomationHub_Manager'], objectIds: [] },
  User: { names: ['AutomationHub_User'], objectIds: [] },
  ReadOnly: { names: ['AutomationHub_ReadOnly'], objectIds: [] },
};

/** Roles that may open a tool when the tool does not declare `allowedRoles`. */
export const DEFAULT_TOOL_ROLES: readonly AppRole[] = ['Admin', 'Manager', 'User'];

/** Roles that see every user's entries in the Activity (audit) log. Everyone else sees only their own. */
export const AUDIT_VIEW_ALL_ROLES: readonly AppRole[] = ['Admin', 'Manager'];

/** Roles that see the administration panel on the Settings page. */
export const ADMIN_ONLY: readonly AppRole[] = ['Admin'];
