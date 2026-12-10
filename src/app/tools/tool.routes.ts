import { Routes } from '@angular/router';

import { roleGuard } from '../core/auth/auth.guard';
import { ToolConfig } from './tool.model';
import { TOOLS_CONFIG } from './tools.config';

const TOOL_ROUTE_PREFIX = '/tools/';

/**
 * Generates one lazy route per tool from the configuration array.
 * Adding an object to TOOLS_CONFIG is all it takes to get a working `/tools/<slug>` page.
 */
export function buildToolRoutes(tools: ToolConfig[]): Routes {
  return tools.flatMap((tool) => {
    if (!tool.route.startsWith(TOOL_ROUTE_PREFIX) || tool.route.length === TOOL_ROUTE_PREFIX.length) {
      console.warn(`[Automation Hub] Tool "${tool.name}" ignored: route "${tool.route}" must start with "${TOOL_ROUTE_PREFIX}".`);
      return [];
    }
    return [
      {
        path: tool.route.slice(TOOL_ROUTE_PREFIX.length),
        title: `${tool.name} · Automation Hub`,
        data: { toolId: tool.id },
        canActivate: [roleGuard],
        loadComponent: () => import('./pages/tool-host/tool-host.component').then((m) => m.ToolHostComponent),
      },
    ];
  });
}

/** Lazy-loaded via `loadChildren` from the app routes: /tools and /tools/<slug>. */
export const TOOLS_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'My Tools · Automation Hub',
    data: { mode: 'all' },
    loadComponent: () => import('./pages/tool-catalog/tool-catalog.component').then((m) => m.ToolCatalogComponent),
  },
  ...buildToolRoutes(TOOLS_CONFIG),
];
