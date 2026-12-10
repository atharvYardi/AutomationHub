import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { TOOLS_CONFIG } from '../../tools/tools.config';
import { AuditService } from './audit.service';
import { AuthService } from './auth.service';
import { AppRole } from './auth.models';

/**
 * Auth guard: the user must have a verified Entra ID session that passed the tenant / domain / role policy.
 * No session -> Microsoft sign-in (silent when the browser is already signed in with the company account).
 */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const outcome = await auth.ensureSession(state.url);
  if (outcome === 'blocked') return router.createUrlTree(['/blocked']);

  // After the sign-in redirect, continue where the user wanted to go.
  const returnUrl = auth.takeReturnUrl();
  if (returnUrl && returnUrl !== state.url) return router.parseUrl(returnUrl);
  return true;
};

/**
 * Role guard. Allowed roles come from `data.roles`, or - on tool routes - from the tool's `allowedRoles`
 * (found through `data.toolId` or the `:id` parameter). Denials are written to the audit log.
 */
export const roleGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const audit = inject(AuditService);

  const toolId = Number(route.data['toolId'] ?? route.paramMap.get('id'));
  const tool = Number.isFinite(toolId) ? TOOLS_CONFIG.find((t) => t.id === toolId) : undefined;
  const dataRoles = route.data['roles'] as readonly AppRole[] | undefined;

  if (tool) {
    if (auth.canAccessTool(tool)) {
      audit.toolAccess(tool.name, tool.id);
      return true;
    }
    audit.permissionDenied(`Access denied to ${tool.name} (role ${auth.role() ?? 'none'})`, undefined, tool.id);
    return router.createUrlTree(['/access-denied'], { queryParams: { from: state.url } });
  }

  if (!dataRoles || auth.hasAnyRole(dataRoles)) return true;
  audit.permissionDenied(`Access denied to ${state.url} (role ${auth.role() ?? 'none'})`);
  return router.createUrlTree(['/access-denied'], { queryParams: { from: state.url } });
};
