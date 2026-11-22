import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Link, Route, Router, Switch } from "wouter";
import { STUDIO_SECTIONS } from "./studioRoutes";

const fixedLocation = (path: string) => () => [path, () => {}] as const;

function renderStudioRoute(path: string): string {
  const sectionRoutes = STUDIO_SECTIONS.map((section) => (
    <Route key={section.key} path={section.path}>
      <main>{section.key}</main>
    </Route>
  ));

  return renderToStaticMarkup(
    <Router hook={fixedLocation(path)}>
      <Route path="/studio" nest>
        <Switch>
          {sectionRoutes}
          <Route>
            <main>not-found</main>
          </Route>
        </Switch>
      </Route>
    </Router>,
  );
}

test("all twelve nested Studio URLs match their declared screens", () => {
  assert.equal(STUDIO_SECTIONS.length, 12);

  for (const section of STUDIO_SECTIONS) {
    const path = section.path === "/" ? "/studio" : `/studio${section.path}`;
    assert.match(renderStudioRoute(path), new RegExp(`<main>${section.key}</main>`));
    assert.doesNotMatch(renderStudioRoute(path), /not-found/);
  }
});

test("dashboard root variants remain routable", () => {
  assert.match(renderStudioRoute("/studio"), /<main>dashboard<\/main>/);
  assert.match(renderStudioRoute("/studio/"), /<main>dashboard<\/main>/);
});

test("nested Studio links do not duplicate /studio and public links escape the nested base", () => {
  const html = renderToStaticMarkup(
    <Router hook={fixedLocation("/studio")}>
      <Route path="/studio" nest>
        <nav>
          {STUDIO_SECTIONS.map((section) => (
            <Link key={section.key} href={section.path}>{section.label}</Link>
          ))}
          <Link href="~/actualites/test-article">Article public</Link>
          <Link href="~/">Accueil public</Link>
        </nav>
      </Route>
    </Router>,
  );

  const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(hrefs.length, 14);
  assert.ok(hrefs.every((href) => !href.startsWith("/studio/studio/")));
  assert.ok(hrefs.includes("/actualites/test-article"));
  assert.ok(hrefs.includes("/"));
  for (const section of STUDIO_SECTIONS.filter(({ path }) => path !== "/")) {
    assert.ok(hrefs.includes(`/studio${section.path}`));
  }
});
