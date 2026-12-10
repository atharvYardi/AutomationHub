/**
 * Separately running web tools that the hub launches (the original Angular + FastAPI projects stay untouched).
 *
 * Each tool is started by `launcher/start-all.ps1` on its own port, taken from `launcher/tools.launcher.json`.
 * KEEP THESE PORTS IN SYNC with that file (frontendPort of each tool).
 *
 * The host name is taken from the address the hub was opened with, so the same links work on
 * http://localhost:4500 and on http://<server-name>:4500 for coworkers on the network.
 */
import { isDevMode } from '@angular/core';

export const EXTERNAL_TOOL_PORTS = {
  homeRent: 4501,
  rdIncome: 4502,
  etlGeneration: 4503,
  etlValidation: 4504,
  marketRent: 4505,
  waitlistEtl: 4506,
} as const;

/**
 * Where a tool is published on IIS, relative to the hub (see deploy/iis/README.md).
 * A tool that has an entry here is served by the hub's own IIS site as a static virtual application
 * (e.g. https://hub.company.com/waitlist-etl/), so no extra port is needed in production.
 */
export const IIS_TOOL_PATHS = {
  waitlistEtl: 'waitlist-etl/',
} as const;

/**
 * Address of a tool. Every tool opens in its own browser tab.
 *  - Development (ng serve, launcher/start-all): the tool's own port on the same host as the hub.
 *  - Production (IIS), when the tool has an `iisPath`: a sub-path of the hub's site.
 */
export function externalToolUrl(port: number, iisPath?: string): string {
  if (iisPath && !isDevMode()) return new URL(iisPath, document.baseURI).toString();
  const { protocol, hostname } = window.location;
  return `${protocol}//${hostname}:${port}/`;
}
