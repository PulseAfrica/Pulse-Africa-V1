import { randomUUID } from "node:crypto";
import { clerkClient } from "@clerk/express";
import { eq } from "drizzle-orm";
import { db, studioUsersTable } from "@workspace/db";
import { logger } from "../lib/logger";

const baseUrl = process.env.STUDIO_AUTH_SMOKE_BASE_URL ?? "http://127.0.0.1:8080";
let createdUserId: string | undefined;
let createdSessionId: string | undefined;
let createdMemberId: string | undefined;

function assertStatus(response: Response, expected: number, testName: string): void {
  if (response.status !== expected) {
    throw new Error(`${testName} expected HTTP ${expected}, received ${response.status}`);
  }
}

async function request(path: string, token?: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(new URL(path, baseUrl), { ...init, headers });
}

async function runSmokeChecks(): Promise<void> {
  if (process.env.NODE_ENV !== "development" || !process.env.CLERK_SECRET_KEY?.startsWith("sk_test_")) {
    throw new Error("This test only runs against a development Clerk instance.");
  }

  const publicResponse = await request("/api/content/articles");
  assertStatus(publicResponse, 200, "Public content regression");

  const anonymousStudioResponse = await request("/api/studio/summary");
  assertStatus(anonymousStudioResponse, 401, "Unauthenticated Studio denial");

  const email = `studio-auth-smoke-${randomUUID()}@example.com`;
  const createdUser = await clerkClient.users.createUser({
    emailAddress: [email],
    password: randomUUID(),
  });
  createdUserId = createdUser.id;

  const session = await clerkClient.sessions.createSession({ userId: createdUser.id });
  createdSessionId = session.id;
  const { jwt } = await clerkClient.sessions.getToken(session.id);

  const member = await db.insert(studioUsersTable).values({
    id: `auth-smoke-${randomUUID()}`,
    clerkUserId: createdUser.id,
    name: "Temporary auth verification account",
    email,
    role: "Journaliste",
    status: "Actif",
  }).returning({ id: studioUsersTable.id });
  createdMemberId = member[0]?.id;
  if (!createdMemberId) throw new Error("Could not create the temporary Studio membership.");

  const firstSessionCheck = await request("/api/studio/auth/status", jwt);
  assertStatus(firstSessionCheck, 200, "Authenticated session");
  const firstStatus = await firstSessionCheck.json() as { isMember?: boolean; role?: string | null };
  if (!firstStatus.isMember || firstStatus.role !== "Journaliste") {
    throw new Error("Authenticated Studio membership was not resolved correctly.");
  }

  const persistentSessionCheck = await request("/api/studio/auth/status", jwt);
  assertStatus(persistentSessionCheck, 200, "Session persistence");

  const roleDenied = await request("/api/studio/users", jwt);
  assertStatus(roleDenied, 403, "Role-based read denial");

  const privilegedMutationDenied = await request("/api/studio/users", jwt, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Not created", email: "unused@example.com", role: "Administrateur" }),
  });
  assertStatus(privilegedMutationDenied, 403, "Role-based mutation denial");

  await db
    .update(studioUsersTable)
    .set({ role: "Administrateur" })
    .where(eq(studioUsersTable.id, createdMemberId));
  const adminStatusCheck = await request("/api/studio/auth/status", jwt);
  assertStatus(adminStatusCheck, 200, "Authorized administrator session");
  const adminStatus = await adminStatusCheck.json() as { isMember?: boolean; role?: string | null };
  if (!adminStatus.isMember || adminStatus.role !== "Administrateur") {
    throw new Error("The temporary administrator role was not resolved correctly.");
  }
  const adminStudioCheck = await request("/api/studio/users", jwt);
  assertStatus(adminStudioCheck, 200, "Authorized administrator route");

  const revokedSession = await clerkClient.sessions.revokeSession(session.id);
  if (revokedSession.status !== "revoked") {
    throw new Error("Clerk did not mark the test session as revoked.");
  }

  logger.info(
    "Studio auth smoke checks passed: public API, anonymous denial, session persistence, member denial, administrator access and session revocation.",
  );
}

runSmokeChecks()
  .catch((error: unknown) => {
    logger.error(
      { errorType: error instanceof Error ? error.name : "UnknownError" },
      "Studio auth smoke checks failed.",
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    if (createdSessionId) {
      try {
        await clerkClient.sessions.revokeSession(createdSessionId);
      } catch {
        process.exitCode = 1;
        logger.warn("Temporary Clerk session cleanup did not complete.");
      }
    }
    if (createdMemberId) {
      try {
        await db.delete(studioUsersTable).where(eq(studioUsersTable.id, createdMemberId));
      } catch {
        process.exitCode = 1;
        logger.error("Temporary Studio membership cleanup did not complete.");
      }
    }
    if (createdUserId) {
      try {
        await clerkClient.users.deleteUser(createdUserId);
      } catch {
        process.exitCode = 1;
        logger.error("Temporary Clerk account cleanup did not complete.");
      }
    }
    await db.$client.end();
  });
