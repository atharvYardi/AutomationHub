# Microsoft Entra ID setup

Automation Hub signs users in with Microsoft Entra ID (Azure AD) using MSAL (authorization code + PKCE),
reads the profile and groups from Microsoft Graph and maps groups to application roles.

Until `clientId` / `tenantId` in `src/app/core/auth/auth.config.ts` are real GUIDs:

- **dev build (`npm start`)** runs in *demo mode* with a mock Admin user, so the UI is still usable.
- **production build** runs in *unconfigured* mode and blocks every user (it never silently falls back to demo).

## 1. Register the application (Entra admin center)

1. Entra ID > App registrations > New registration.
2. Supported account types: **Accounts in this organizational directory only (single tenant)**.
3. Redirect URI, platform **Single-page application**:
   - `http://localhost:4200` (and any other dev port you use)
   - `https://<your-production-host>`
   - the same origins with `/signed-out` appended (post-logout redirect), e.g. `http://localhost:4200/signed-out`
4. Copy **Application (client) ID** and **Directory (tenant) ID**.

## 2. API permissions

| Permission | Type | Why | Admin consent |
| --- | --- | --- | --- |
| `User.Read` | Delegated | profile, manager, photo | not required |
| `GroupMember.Read.All` | Delegated | read group names (`AutomationHub_*`) | **required** |

If you cannot get `GroupMember.Read.All`, skip it and use the token `groups` claim instead:

1. App registration > Token configuration > Add groups claim > *Security groups* (ID token).
2. Put each group's **object ID** into `objectIds` in `src/app/core/auth/rbac.config.ts`.

(Users in more than ~200 groups get a "groups overage" and no claim; use `GroupMember.Read.All` for them.)

## 3. Create the four groups

Create security groups and add members:

| Group | Role |
| --- | --- |
| `AutomationHub_Admin` | Admin |
| `AutomationHub_Manager` | Manager |
| `AutomationHub_User` | User |
| `AutomationHub_ReadOnly` | ReadOnly |

A user with several groups gets the highest role. A user in none of them is blocked ("no role").

## 4. Fill in the config

`src/app/core/auth/auth.config.ts`

```ts
export const AUTH_CONFIG: AuthConfig = {
  clientId: '<application client id>',
  tenantId: '<directory tenant id>',
  allowedDomains: ['yourcompany.com'],   // fail-closed: empty list blocks everyone
  domainHint: 'yourcompany.com',         // optional, speeds up the Microsoft sign-in
  api: { baseUrl: '', scopes: [] },      // set when a backend exists (see below)
  session: { idleTimeoutMinutes: 30, warnBeforeMinutes: 2, refreshIntervalMinutes: 5 },
};
```

## 5. Tool access

Each tool in `src/app/tools/tools.config.ts` has `allowedRoles`. Tools the user may not open are removed from the
sidebar, dashboard, catalog and search, and their routes are protected by `roleGuard` (redirect to `/access-denied`).
A tool without `allowedRoles` uses `DEFAULT_TOOL_ROLES` (Admin, Manager, User).

## What is enforced where

| Check | Where |
| --- | --- |
| Tenant (`tid`), audience, issuer, expiry | `access-policy.ts` `validateTokenClaims` |
| Personal Microsoft accounts | tenant `9188040d-...` / `idp` claim -> blocked |
| Guests / external users | `userType`, `#EXT#` in UPN -> blocked |
| Email domain allow-list | `evaluateIdentity` |
| Roles from groups | `mapGroupsToRoles` / `highestRole` |
| Route protection | `authGuard`, `roleGuard` |
| Silent refresh, idle timeout, logout on expiry | `AuthService`, `SessionTimeoutService` |
| Audit (login, logout, tool access/launch, errors, denials) | `AuditService` -> Activity log (+ optional API) |

Unit tests for the policy functions: `npx ng test --watch=false`.

## Important: this is a client-side app

Everything above runs in the browser, so it controls what the UI shows, but it cannot protect data on its own.
Any real data or action must be protected by a backend that validates the access token. **No backend exists in this
repository**; the audit log is stored in `localStorage` unless you set `api.baseUrl`.

## Backend (ASP.NET Core) - reference only, not part of this repo

Expose an API app registration (Application ID URI `api://<api-client-id>`, scope `access_as_user`, and app roles or
group claims), then set `AUTH_CONFIG.api = { baseUrl: 'https://api.example.com', scopes: ['api://<api-client-id>/access_as_user'] }`.
The Angular interceptor then attaches the bearer token to calls to that base URL only.

```csharp
// Program.cs
using Microsoft.Identity.Web;

var builder = WebApplication.CreateBuilder(args);

builder.Services
    .AddAuthentication(Microsoft.AspNetCore.Authentication.JwtBearer.JwtBearerDefaults.AuthenticationScheme)
    .AddMicrosoftIdentityWebApi(builder.Configuration.GetSection("AzureAd"));   // validates issuer, audience, signature, lifetime

builder.Services.AddAuthorization(o =>
{
    // "groups" claim holds group object ids; map them to policies.
    o.AddPolicy("Admin",   p => p.RequireClaim("groups", builder.Configuration["Groups:Admin"]!));
    o.AddPolicy("Manager", p => p.RequireClaim("groups", builder.Configuration["Groups:Admin"]!, builder.Configuration["Groups:Manager"]!));
    o.AddPolicy("User",    p => p.RequireClaim("groups", builder.Configuration["Groups:Admin"]!, builder.Configuration["Groups:Manager"]!, builder.Configuration["Groups:User"]!));
    o.AddPolicy("AnyRole", p => p.RequireClaim("groups",
        builder.Configuration["Groups:Admin"]!, builder.Configuration["Groups:Manager"]!,
        builder.Configuration["Groups:User"]!,  builder.Configuration["Groups:ReadOnly"]!));
});

builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
    p.WithOrigins("https://<your-production-host>", "http://localhost:4200").AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

// Receives the same JSON the Angular AuditService posts.
app.MapPost("/audit", (AuditEvent e, HttpContext ctx) =>
{
    // Never trust the client's identity fields: take them from the validated token.
    var oid = ctx.User.GetObjectId();
    // persist (oid, e.Type, e.Message, e.ToolId, e.At) ...
    return Results.Accepted();
}).RequireAuthorization("AnyRole");

app.MapGet("/admin/settings", () => Results.Ok()).RequireAuthorization("Admin");

app.Run();

// Matches the ActivityEntry JSON posted by the Angular app (id, type, message, user, userId, at, toolId).
public record AuditEvent(string Id, string Type, string Message, string User, string? UserId, DateTime At, int? ToolId);
```

`appsettings.json`

```json
{
  "AzureAd": {
    "Instance": "https://login.microsoftonline.com/",
    "TenantId": "<directory tenant id>",
    "ClientId": "<api client id>",
    "Audience": "api://<api-client-id>"
  },
  "Groups": { "Admin": "<oid>", "Manager": "<oid>", "User": "<oid>", "ReadOnly": "<oid>" }
}
```