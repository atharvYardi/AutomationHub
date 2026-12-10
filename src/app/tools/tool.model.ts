import { Type } from '@angular/core';

import { AppRole } from '../core/auth/auth.models';

export type ToolStatus = 'active' | 'beta' | 'maintenance' | 'coming-soon';

/** Lazy loader for a tool's own workspace UI (a standalone component). */
export type ToolLoader = () => Promise<Type<unknown>>;

/**
 * Everything the portal needs to know about a tool.
 * Add one object to TOOLS_CONFIG (tools.config.ts) and the tool shows up in the catalog,
 * search, filters, and gets its own route automatically.
 */
export interface ToolConfig {
  id: number;
  name: string;
  description: string;
  /** Material icon ligature name, e.g. "compare_arrows". */
  icon: string;
  category: string;
  /** Must start with "/tools/". Becomes a lazy route automatically. */
  route: string;
  status: ToolStatus;
  version: string;
  /** Accent colour used for the icon tile and glow. */
  accent: string;
  /** Estimated minutes a successful run saves compared to doing it by hand. */
  manualMinutes: number;
  /** Short label on the catalog card pill (e.g. HOME, RD). */
  badge?: string;
  tags?: string[];
  /** Shown on the application card ("Maintained by …"). */
  maintainer?: { name: string; email?: string };
  /**
   * Roles allowed to see and open the tool (Entra group -> role, see core/auth/rbac.config.ts).
   * Users without one of these roles do not see the tool anywhere. Defaults to DEFAULT_TOOL_ROLES.
   */
  allowedRoles?: readonly AppRole[];
  /**
   * Optional: lazy-load the tool's own standalone component into the tool page.
   * Leave out for tools that are not built yet - the portal shows the default tool page.
   */
  loadComponent?: ToolLoader;
  /**
   * Optional: URL of a separately running web application (e.g. the HOME / RD Angular tools).
   * Clicking the tool opens this address in a NEW browser tab (the tool is never embedded in the dashboard).
   * See external-tools.config.ts, tool-launcher.service.ts and launcher/ for how it is addressed and started.
   */
  externalUrl?: string;
  /**
   * Optional: a standard Excel template users download, fill in offline and upload again.
   * Adds a "Download Template" button to the tool's card and a template panel (download + file check) to its page.
   */
  template?: ToolTemplate;
}

/** A downloadable template served from the hub (public/downloads). */
export interface ToolTemplate {
  /** URL relative to the hub, e.g. "downloads/MarketRent_StandardTemplate.xlsx". */
  url: string;
  /** Name the file is saved as. */
  fileName: string;
  /** Accepted upload extensions (lower case, with dot). Only these pass the hub's file check. */
  extensions: readonly string[];
  /** Largest accepted upload in MB. */
  maxSizeMb: number;
}

/** A tool as displayed: configuration + real usage numbers + user state. */
export interface ToolView extends ToolConfig {
  /** Times the tool was opened (counted from the Activity Log: only what the signed-in user may see). */
  launches: number;
  /** Different people who opened it. */
  users: number;
  /** When the signed-in user last opened it (null = never). */
  lastUsed: Date | null;
  isFavorite: boolean;
  /** False for tools under maintenance or not released yet. */
  launchable: boolean;
}

export const STATUS_LABELS: Record<ToolStatus, string> = {
  active: 'Active',
  beta: 'Beta',
  maintenance: 'Maintenance',
  'coming-soon': 'Coming soon',
};
