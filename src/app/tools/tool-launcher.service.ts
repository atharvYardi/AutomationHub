import { Location } from '@angular/common';
import { Injectable, inject } from '@angular/core';

import { UserService } from '../core/services/user.service';
import { ToolConfig } from './tool.model';

type Launchable = Pick<ToolConfig, 'route' | 'externalUrl'>;

/**
 * Where a tool opens: ALWAYS in its own browser tab, never inside the dashboard.
 *
 *  - Independent web tools (HOME, RD, ETL, Market Rent ...) open at their own address.
 *    The URL carries the signed-in user as hub_user / hub_name / hub_role (+ hub=automation-hub), so a tool can
 *    greet the user or pick a role if it chooses to read them. Tools that ignore the parameters keep working.
 *    Only identity details go into the URL: never tokens or passwords.
 *  - Tools that live inside the hub open their own hub route (/tools/<slug>) in the new tab. That tab shares the
 *    sign-in with the dashboard tab because Microsoft Entra ID's session is kept in localStorage (msal.providers.ts).
 */
@Injectable({ providedIn: 'root' })
export class ToolLauncherService {
  private readonly location = inject(Location);
  private readonly user = inject(UserService);

  /** The address to open in the new tab (use it as the href of a `target="_blank"` link). */
  href(tool: Launchable): string {
    if (tool.externalUrl) return this.withUserContext(tool.externalUrl);
    return window.location.origin + this.location.prepareExternalUrl(tool.route);
  }

  /** Opens the tool in a new tab. Call from a click handler (browsers only allow tabs opened by a user action). */
  open(tool: Launchable): void {
    // noopener: the new tab gets no reference back to the dashboard window.
    window.open(this.href(tool), '_blank', 'noopener');
  }

  private withUserContext(url: string): string {
    const target = new URL(url);
    const me = this.user.profile();
    target.searchParams.set('hub', 'automation-hub');
    if (me.email) {
      target.searchParams.set('hub_user', me.email);
      target.searchParams.set('hub_name', me.name);
      if (me.appRole) target.searchParams.set('hub_role', me.appRole);
    }
    return target.toString();
  }
}
