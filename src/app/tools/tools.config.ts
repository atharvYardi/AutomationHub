import { EXTERNAL_TOOL_PORTS, IIS_TOOL_PATHS, externalToolUrl } from './external-tools.config';
import { ToolConfig } from './tool.model';

/**
 * THE TOOL REGISTRY.
 *
 * To add a tool, append one object here. Nothing else is required:
 *  - it appears in My Tools, Favorites, search and category filters
 *  - a lazy route is generated for its `route` (see tool.routes.ts)
 *  - /tool/<id> also opens it
 *
 * `allowedRoles` controls who sees the tool (Entra group -> role). Omit it to use DEFAULT_TOOL_ROLES
 * (Admin, Manager, User). Hidden tools disappear from catalog, search, and routes.
 *
 * When the real tool UI exists, add `loadComponent: () => import('./my-tool/my-tool.component').then(m => m.MyToolComponent)`
 * and it will be rendered inside the standard tool page.
 */
export const TOOLS_CONFIG: ToolConfig[] = [
  {
    id: 13,
    name: 'HOME Rent Limit Package Generator',
    badge: 'HOME',
    description: 'Build the HOME rent limit package: import buildings, fetch county data, map Voyager and generate the .pkg.',
    icon: 'home_work',
    category: 'Affordable Housing',
    route: '/tools/home-rent-limit',
    status: 'active',
    version: '1.0.0',
    accent: '#0ea5e9',
    manualMinutes: 60,
    tags: ['home', 'rent', 'limit', 'package', 'affordable'],
    allowedRoles: ['Admin', 'Manager', 'User'],
    externalUrl: externalToolUrl(EXTERNAL_TOOL_PORTS.homeRent),
  },
  {
    id: 14,
    name: 'RD Income Limit Package Generator',
    badge: 'RD',
    description: 'Build the RD income limit package: import buildings, fetch county data, map Voyager and generate the .pkg.',
    icon: 'request_quote',
    category: 'Affordable Housing',
    route: '/tools/rd-income-limit',
    status: 'active',
    version: '1.0.0',
    accent: '#10b981',
    manualMinutes: 60,
    tags: ['rd', 'income', 'limit', 'package', 'affordable'],
    allowedRoles: ['Admin', 'Manager', 'User'],
    externalUrl: externalToolUrl(EXTERNAL_TOOL_PORTS.rdIncome),
  },
  {
    id: 15,
    name: 'ETL Generation',
    badge: 'ETL',
    description:
      'Generate ETL load tables (modules A to L) from source workbooks, validate them and export to Excel.',
    maintainer: { name: 'Amit S Jadhav' },
    icon: 'dataset',
    category: 'ETL',
    route: '/tools/etl-generation',
    status: 'active',
    version: '0.1.0',
    accent: '#f43f5e',
    manualMinutes: 60,
    tags: ['etl', 'generation', 'excel', 'migration'],
    allowedRoles: ['Admin', 'Manager', 'User'],
    externalUrl: externalToolUrl(EXTERNAL_TOOL_PORTS.etlGeneration),
  },
  {
    id: 16,
    name: 'Affordable Implementation Validation',
    badge: 'ETL',
    description: 'Validate affordable implementation data module by module before go-live, with a clear list of issues to fix.',
    icon: 'rule',
    category: 'ETL',
    route: '/tools/etl-validation',
    status: 'active',
    version: '0.1.0',
    accent: '#84cc16',
    manualMinutes: 90,
    tags: ['etl', 'validation', 'affordable', 'implementation'],
    allowedRoles: ['Admin', 'Manager', 'User'],
    externalUrl: externalToolUrl(EXTERNAL_TOOL_PORTS.etlValidation),
  },
  {
    id: 17,
    name: 'Market Rent Package Generator',
    badge: 'Market',
    description: 'Upload the Standard Template with new market rents and generate a ready-to-run Voyager .pkg package.',
    icon: 'sell',
    category: 'Affordable Housing',
    route: '/tools/market-rent',
    status: 'active',
    version: '1.0.0',
    accent: '#f59e0b',
    manualMinutes: 45,
    tags: ['market', 'rent', 'template', 'package', 'affordable'],
    allowedRoles: ['Admin', 'Manager', 'User'],
    externalUrl: externalToolUrl(EXTERNAL_TOOL_PORTS.marketRent),
    template: {
      url: 'downloads/MarketRent_StandardTemplate.xlsx',
      fileName: 'MarketRent_StandardTemplate.xlsx',
      extensions: ['.xlsx'],
      maxSizeMb: 25,
    },
  },
  {
    id: 18,
    name: 'Waitlist ETL',
    badge: 'Waitlist',
    description: 'Import affordable waiting list data, validate it and generate the ETL CSV files or a bulk Voyager .pkg.',
    icon: 'format_list_numbered',
    category: 'Affordable Housing',
    route: '/tools/waitlist-etl',
    status: 'active',
    version: '1.0.0',
    accent: '#8b5cf6',
    manualMinutes: 60,
    tags: ['waitlist', 'etl', 'import', 'validation', 'package', 'affordable'],
    allowedRoles: ['Admin', 'Manager', 'User'],
    externalUrl: externalToolUrl(EXTERNAL_TOOL_PORTS.waitlistEtl, IIS_TOOL_PATHS.waitlistEtl),
  },
];
