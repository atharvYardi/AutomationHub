import { Routes } from '@angular/router';

import { authGuard, roleGuard } from './core/auth/auth.guard';
import { ShellComponent } from './layout/shell/shell.component';

const SUFFIX = ' · Automation Hub';

const catalog = () => import('./tools/pages/tool-catalog/tool-catalog.component').then((m) => m.ToolCatalogComponent);

/** Every page is lazy-loaded; the shell (sidebar + header) is the only eager component. */
export const routes: Routes = [
  // Public pages (no sign-in needed). They must come before the guarded shell, whose `**` child matches everything.
  {
    path: 'signed-out',
    title: 'Signed out' + SUFFIX,
    loadComponent: () => import('./features/auth/signed-out.component').then((m) => m.SignedOutComponent),
  },
  {
    path: 'blocked',
    title: 'Access blocked' + SUFFIX,
    loadComponent: () => import('./features/auth/blocked.component').then((m) => m.BlockedComponent),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard], // Microsoft Entra ID sign-in + tenant / domain / role policy
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Dashboard' + SUFFIX,
        loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      // /tools and /tools/<slug> – one route per entry in tools.config.ts
      {
        path: 'tools',
        loadChildren: () => import('./tools/tool.routes').then((m) => m.TOOLS_ROUTES),
      },
      {
        path: 'tool/:id',
        title: 'Tool' + SUFFIX,
        canActivate: [roleGuard], // the tool's allowedRoles
        loadComponent: () => import('./tools/pages/tool-host/tool-host.component').then((m) => m.ToolHostComponent),
      },
      {
        path: 'access-denied',
        title: 'Access denied' + SUFFIX,
        loadComponent: () => import('./features/auth/access-denied.component').then((m) => m.AccessDeniedComponent),
      },
      { path: 'favorites', title: 'Favorites' + SUFFIX, data: { mode: 'favorites' }, loadComponent: catalog },
      { path: 'recent', title: 'Recent' + SUFFIX, data: { mode: 'recent' }, loadComponent: catalog },
      {
        path: 'reports',
        title: 'Reports' + SUFFIX,
        loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent),
      },
      {
        path: 'settings',
        title: 'Settings' + SUFFIX,
        loadComponent: () => import('./features/settings/settings.component').then((m) => m.SettingsComponent),
      },
      {
        path: 'activity',
        title: 'Activity Log' + SUFFIX,
        loadComponent: () => import('./features/activity/activity.component').then((m) => m.ActivityComponent),
      },
      {
        path: '**',
        title: 'Not found' + SUFFIX,
        loadComponent: () => import('./features/not-found/not-found.component').then((m) => m.NotFoundComponent),
      },
    ],
  },
];
