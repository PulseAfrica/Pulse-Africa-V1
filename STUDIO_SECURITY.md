# Pulse Africa Studio security

## Authentication and authorization

- Sign-in, sign-up, password verification and session lifecycle are managed by the Replit-provisioned Clerk tenant. Pulse Africa does not store passwords or session tokens.
- Studio API requests are verified by Clerk middleware. Studio data and mutations additionally require an active `studio_users` membership linked to that Clerk user ID.
- The server enforces roles for each Studio operation. Hiding a menu item or button is only a usability measure; it is not the authorization boundary.
- Existing Studio rows without a Clerk user ID do not grant access, even if their stored role or status says “Administrateur” or “Actif”.
- Studio invitations are sent through Clerk. A verified invited address is linked to its pending Studio membership on the first authenticated Studio access.
- Public content APIs remain public and are not covered by Studio authorization.

## Initial administrator

1. Create an account through the app’s Clerk sign-up screen and complete email verification.
2. Set the non-secret `STUDIO_BOOTSTRAP_ADMIN_EMAIL` environment variable to that same verified address.
3. Run `pnpm --filter @workspace/api-server run studio:bootstrap-admin` in the intended environment, with that environment’s Clerk and database configuration.

The script does not create a password or print credentials. It resolves an existing verified Clerk account and links it to the app database. A singleton database record makes the first grant one-time; rerunning the command never restores a role that was later removed. Recovery from a consumed bootstrap requires an authorized database operation.

Development and production Clerk accounts are separate. Bootstrap each environment independently; a development identity or database row does not grant production access. Production bootstrap has not been run by this change.

## Remaining production work

- Configure and verify the production owner account, Clerk email delivery/domain, invitation flow and production bootstrap before enabling Studio for real staff.
- MFA and session lifetime are not forced by application code; review and configure these policies in Clerk for the production environment.
- Add a persistent audit trail for role changes, content mutations, moderation decisions and privileged access.
- Add application-level rate limiting and operational alerts for repeated authentication or authorization failures.
- `pnpm --filter @workspace/api-server run test:auth-smoke` creates and removes a temporary account in the development Clerk instance and checks public access, protected routes, role denial, session reuse and revocation. It does not replace a browser test of password sign-in, invitation acceptance or the visible sign-out control with a real owner account.

Do not copy Clerk credentials, password data or production account records into development.
