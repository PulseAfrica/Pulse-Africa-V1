---
name: Wouter layout routing
description: Non-obvious routing constraint for the shared public layout.
---

Shared public pages must be rendered inside a catch-all Wouter `Route` that contains the nested page `Switch`. In this project, making the layout wrapper an exact `/` route causes article, notification, and other secondary routes to render an empty page while the home route still works.

**Why:** The first responsive route check exposed that the exact wrapper matched only the homepage, so the failure was silent and looked like a blank preview rather than a routing error.

**How to apply:** When adding public pages, preserve the catch-all layout wrapper and keep the route-specific pages inside its nested `Switch`; validate at least one non-home public URL after routing changes.

Inside a Wouter `Route` with `nest`, navigation targets are relative to that nested router. Use the `~/` prefix in `Redirect` or `Link` when leaving the nested route for a top-level destination such as `/sign-in`; a plain `/sign-in` can resolve as `/studio/sign-in`.

**Why:** The Studio guard rendered for an unauthenticated visit but its plain `/sign-in` redirect stayed under the nested `/studio` route, leaving a blank screen.

**How to apply:** When a nested route guard redirects outside its section, use Wouter's absolute `~/` target and verify the resulting path from a direct mobile preview entry.