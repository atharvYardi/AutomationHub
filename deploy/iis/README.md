# IIS deployment: Automation Hub + Waitlist ETL Tool

```
https://hub.company.com/                 Automation Hub   (physical path: publish\hub)
https://hub.company.com/waitlist-etl/    Waitlist ETL Tool (virtual application: publish\waitlist-etl)
```

The Waitlist ETL Tool is a client-side Angular app (no API, no database). IIS only serves static files.
Both apps are plain static sites, so no .NET or Node.js is needed on the server.

## 1. Build

```powershell
powershell -ExecutionPolicy Bypass -File deploy\iis\publish-iis.ps1
```

Output goes to `deploy\iis\publish\` (`hub` and `waitlist-etl`, each with its own `web.config`).
The Waitlist ETL project is only read; its build output is written here, not into the tool folder.
Options: `-SkipHub`, `-SkipWaitlist`, `-WaitlistRoot <path>`.

## 2. IIS prerequisites

- Web Server (IIS) with **Static Content** and **Default Document**
- **URL Rewrite** module (only for the hub's single-page-app fallback)
- HTTPS binding. Microsoft sign-in (MSAL) needs HTTPS on any host other than `localhost`.

## 3. Create the site

1. Site `AutomationHub` -> physical path = `publish\hub`, HTTPS binding for your host name.
2. Right-click the site -> **Add Application** -> alias `waitlist-etl`, physical path = `publish\waitlist-etl`.
   (Equivalent: `appcmd add app /site.name:AutomationHub /path:/waitlist-etl /physicalPath:<...>\publish\waitlist-etl`)
3. Browse to `https://<host>/` and click **Waitlist ETL Tool**: it opens `https://<host>/waitlist-etl/` in a new tab.

Routing: the hub uses path routing (`hub.web.config` rewrites unknown URLs to `index.html`).
The Waitlist ETL Tool uses hash routing (`#/waitlist-data`), so refresh and bookmarks work with no rewrite rules.
`publish-iis.ps1` builds it with `--base-href /waitlist-etl/`, so the application must be created with the alias `waitlist-etl`.
The hub picks the `/waitlist-etl/` address automatically in production builds (`IIS_TOOL_PATHS` in
`src/app/tools/external-tools.config.ts`); in development it uses port 4506.

## 4. Microsoft sign-in

The hub uses its existing Microsoft Entra ID sign-in. Production builds refuse to run until
`src/app/core/auth/auth.config.ts` has the real `clientId` and `tenantId` (see `docs/ENTRA_SETUP.md`),
then rebuild. Add `https://<host>/` as a **Single-page application** redirect URI in the app registration.

- The Waitlist ETL card is visible and launchable for the roles Admin, Manager and User (`allowedRoles` in `tools.config.ts`).
- Because the tool is published under the hub's own origin, it shares the hub's browser session and the hub passes the
  signed-in user to it (`hub_user`, `hub_name`, `hub_role` URL parameters).
- The tool itself has no sign-in code, and its files are static. If its address must be closed to people who are not
  signed in, protect the `/waitlist-etl` application in IIS (for example Windows Authentication, after unlocking the
  section: `appcmd unlock config -section:system.webServer/security/authentication/windowsAuthentication`)
  or put the site behind Microsoft Entra Application Proxy / Easy Auth.

## 5. Other tools in production

The five other integrated tools (HOME, RD, ETL Generation, ETL Validation, Market Rent) still open on their own ports
(4501-4505) on the hub's host name. Publish each the same way and add an entry to `IIS_TOOL_PATHS` to move them under
the hub's address.
