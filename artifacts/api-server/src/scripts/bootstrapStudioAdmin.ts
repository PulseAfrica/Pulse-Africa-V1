import { clerkClient } from "@clerk/express";
import { eq, sql } from "drizzle-orm";
import {
  db,
  studioAdminBootstrapTable,
  studioUsersTable,
} from "@workspace/db";
import { logger } from "../lib/logger";

class BootstrapError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = "BootstrapError";
  }
}

async function bootstrapStudioAdmin(): Promise<void> {
  const configuredEmail = process.env.STUDIO_BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  if (!configuredEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail)) {
    throw new BootstrapError("MISSING_OR_INVALID_EMAIL", "Configure a valid bootstrap email.");
  }
  if (!process.env.CLERK_SECRET_KEY) {
    throw new BootstrapError("CLERK_NOT_CONFIGURED", "Clerk server credentials are unavailable.");
  }

  const { data: matchingUsers } = await clerkClient.users.getUserList({
    emailAddress: [configuredEmail],
    limit: 10,
  });
  const verifiedMatches = matchingUsers.filter((user) =>
    user.emailAddresses.some(
      (email) =>
        email.emailAddress.trim().toLowerCase() === configuredEmail &&
        email.verification?.status === "verified",
    ),
  );
  if (verifiedMatches.length !== 1) {
    throw new BootstrapError("NO_VERIFIED_ACCOUNT", "The configured email needs one verified Clerk account.");
  }

  const account = verifiedMatches[0]!;
  const displayName = [account.firstName, account.lastName].filter(Boolean).join(" ").trim() || configuredEmail;

  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(7329012)`);
    const [existingClaim] = await tx
      .select()
      .from(studioAdminBootstrapTable)
      .where(eq(studioAdminBootstrapTable.id, "primary"))
      .limit(1);

    if (existingClaim) {
      return {
        claimed: false,
        sameAccount: existingClaim.clerkUserId === account.id,
      };
    }

    const [claim] = await tx
      .insert(studioAdminBootstrapTable)
      .values({ id: "primary", clerkUserId: account.id })
      .onConflictDoNothing()
      .returning();
    if (!claim) {
      return { claimed: false, sameAccount: false };
    }

    const [existingMember] = await tx
      .select()
      .from(studioUsersTable)
      .where(eq(studioUsersTable.email, configuredEmail))
      .limit(1);

    if (existingMember?.clerkUserId && existingMember.clerkUserId !== account.id) {
      throw new BootstrapError("IDENTITY_CONFLICT", "The email is linked to a different identity.");
    }

    if (existingMember) {
      await tx
        .update(studioUsersTable)
        .set({
          clerkUserId: account.id,
          name: displayName,
          role: "Administrateur",
          status: "Actif",
        })
        .where(eq(studioUsersTable.id, existingMember.id));
    } else {
      await tx.insert(studioUsersTable).values({
        id: `user-${account.id}`,
        clerkUserId: account.id,
        name: displayName,
        email: configuredEmail,
        role: "Administrateur",
        status: "Actif",
      });
    }

    return { claimed: true, sameAccount: true };
  });

  if (!result.claimed && !result.sameAccount) {
    throw new BootstrapError("BOOTSTRAP_ALREADY_CLAIMED", "The initial setup was claimed by another account.");
  }
  if (!result.claimed) {
    logger.info("The initial Studio admin was already configured; no privileges were changed.");
    return;
  }
  logger.info("The verified account was linked as the initial Studio administrator.");
}

bootstrapStudioAdmin()
  .catch((error: unknown) => {
    logger.error(
      { errorCode: error instanceof BootstrapError ? error.code : "UNEXPECTED" },
      "Studio admin bootstrap failed. Check the configuration and verified account, then retry.",
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$client.end();
  });
