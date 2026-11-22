import assert from "node:assert/strict";
import test from "node:test";
import { isStudioRole, roleCanPerform } from "./studioPermissions";
import { requireStudioPermission } from "../middlewares/studioAccess";
import type { Request, Response } from "express";

function checkMiddleware(role: string | undefined, permission: string) {
  let statusCode = 200;
  let body: unknown;
  let passed = false;
  const response = {
    locals: role ? { studioUser: { role } } : {},
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(value: unknown) {
      body = value;
      return this;
    },
  } as unknown as Response;

  requireStudioPermission(permission)({} as Request, response, () => {
    passed = true;
  });

  return { statusCode, body, passed };
}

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

test("server permission middleware denies missing roles and unknown permissions", () => {
  const missingRole = checkMiddleware(undefined, "article:read");
  assert.equal(missingRole.statusCode, 403);
  assert.equal(missingRole.passed, false);
  assert.deepEqual(missingRole.body, {
    error: "Votre rôle ne permet pas cette action.",
    code: "ROLE_FORBIDDEN",
  });

  const unknownPermission = checkMiddleware("Administrateur", "unknown:action");
  assert.equal(unknownPermission.statusCode, 403);
  assert.equal(unknownPermission.passed, false);
});

test("server permission middleware permits content writers but protects administration", () => {
  assert.equal(checkMiddleware("Journaliste", "article:write").passed, true);
  assert.equal(checkMiddleware("Journaliste", "article:delete").statusCode, 403);
  assert.equal(checkMiddleware("Éditeur", "show:delete").passed, true);
  assert.equal(checkMiddleware("Éditeur", "users:manage").statusCode, 403);
  assert.equal(checkMiddleware("Modérateur", "report:moderate").passed, true);
  assert.equal(checkMiddleware("Modérateur", "settings:write").statusCode, 403);
  assert.equal(checkMiddleware("Administrateur", "users:manage").passed, true);
});
