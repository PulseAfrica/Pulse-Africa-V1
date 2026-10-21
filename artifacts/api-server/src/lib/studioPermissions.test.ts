import assert from "node:assert/strict";
import test from "node:test";
import { isStudioRole, roleCanPerform } from "./studioPermissions";

test("journalists can edit newsroom content but cannot delete it or manage accounts", () => {
  assert.equal(roleCanPerform("Journaliste", "article:write"), true);
  assert.equal(roleCanPerform("Journaliste", "video:write"), true);
  assert.equal(roleCanPerform("Journaliste", "article:delete"), false);
  assert.equal(roleCanPerform("Journaliste", "users:manage"), false);
});

test("moderators can review reports but cannot change Studio settings", () => {
  assert.equal(roleCanPerform("Modérateur", "comment:moderate"), true);
  assert.equal(roleCanPerform("Modérateur", "report:moderate"), true);
  assert.equal(roleCanPerform("Modérateur", "settings:write"), false);
  assert.equal(roleCanPerform("Modérateur", "users:manage"), false);
});

test("administrative capabilities are limited to administrators", () => {
  assert.equal(roleCanPerform("Administrateur", "users:manage"), true);
  assert.equal(roleCanPerform("Éditeur", "users:manage"), false);
  assert.equal(roleCanPerform("Lecteur", "dashboard:read"), false);
  assert.equal(isStudioRole("Administrateur"), true);
  assert.equal(isStudioRole("Lecteur"), false);
});
