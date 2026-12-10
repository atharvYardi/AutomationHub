# Automation Hub

Central launchpad for Yardi implementation automations. Angular 19 (standalone, signals), Angular Material, Bootstrap grid, Microsoft Entra ID (MSAL).

Integrated tools are **separate apps** opened in a new browser tab; the hub does not embed them.

## Quick start

```bash
cd automation-hub
npm ci
npm run start:all    # hub :4500 + configured tools (see launcher)
```

Open **http://localhost:4500/**

- Hub only: `npx ng serve --port 4500`
- Stop launcher processes: `npm run stop:all`

## Repository layout (sibling tools)

The hub expects other projects next to it under `Implementation/`, for example:

```
Implementation/
  All Tool/automation-hub/          ← this repo
  Rd & Home/angular-home-rent-tool/
  Rd & Home/angular-rd-income-tool/
  Angular Validation tool/...
  Market Rent Tool/...
  WaitlistAngular/...
```

Tool paths and ports live in **`launcher/tools.launcher.json`** (paths are relative to `automation-hub/`). Copy **`launcher/tools.launcher.example.json`** if you need a minimal template.

| Service | Dev URL |
| --- | --- |
| Automation Hub | http://localhost:4500/ |
| HOME Rent Limit Package Generator | http://localhost:4501/ |
| RD Income Limit Package Generator | http://localhost:4502/ |
| ETL Generation | http://localhost:4503/ |
| Affordable Implementation Validation | http://localhost:4504/ |
| Market Rent Package Generator | http://localhost:4505/ |
| Waitlist ETL | http://localhost:4506/ |

Before first `start:all`, run each tool’s setup once (`npm install` in its frontend; `scripts\setup.bat` for Python APIs where applicable). Logs: `launcher/logs/`.

## Production build

```bash
npm run build
```

Output: `dist/automation-hub/`. IIS notes: `deploy/iis/README.md`.

## Authentication

Configure Entra ID in `src/app/core/auth/auth.config.ts` (see `docs/ENTRA_SETUP.md`).

- Real GUIDs → Entra SSO in all builds  
- Placeholder IDs + `ng serve` → demo user (local UI only)  
- Placeholder IDs + production build → sign-in blocked (fail-closed)

## Adding a tool

Edit `src/app/tools/tools.config.ts` (`TOOLS_CONFIG`). For an external Angular app, set `externalUrl` and add a matching entry in `launcher/tools.launcher.json` + `src/app/tools/external-tools.config.ts` ports.

## Key routes

| Route | Purpose |
| --- | --- |
| `/tools` | My Tools catalog |
| `/favorites`, `/recent` | Filtered views |
| `/settings` | Theme, layout, about / version |
| `/activity` | Local activity log |

## License / data

No secrets belong in git. Favorites, settings, and activity are stored in the browser (`localStorage`). Mock JSON under `public/mock/` is for demo notifications only.