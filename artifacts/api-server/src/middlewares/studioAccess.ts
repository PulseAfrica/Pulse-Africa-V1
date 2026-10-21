import { getAuth } from "@clerk/express";
import { and, eq } from "drizzle-orm";
import type { RequestHandler } from "express";
import { db, studioUsersTable } from "@workspace/db";
import { isStudioRole, roleCanPerform } from "../lib/studioPermissions";

export const requireClerkIdentity: RequestHandler = (req, res, next) => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Connexion requise.", code: "AUTH_REQUIRED" });
    return;
  }
  res.locals.clerkUserId = userId;
  next();
};

export const requireStudioMembership: RequestHandler = async (req, res, next) => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Connexion requise.", code: "AUTH_REQUIRED" });
    return;
  }

  const [studioUser] = await db
    .select()
    .from(studioUsersTable)
    .where(and(eq(studioUsersTable.clerkUserId, userId), eq(studioUsersTable.status, "Actif")))
    .limit(1);

  if (!studioUser || !isStudioRole(studioUser.role)) {
    res.status(403).json({ error: "Votre compte n’a pas accès au Studio.", code: "STUDIO_ACCESS_DENIED" });
    return;
  }

  res.locals.clerkUserId = userId;
  res.locals.studioUser = studioUser;
  next();
};

export function requireStudioPermission(action: string): RequestHandler {
  return (_req, res, next) => {
    const studioUser = res.locals.studioUser as typeof studioUsersTable.$inferSelect | undefined;
    if (!studioUser || !roleCanPerform(studioUser.role, action)) {
      res.status(403).json({ error: "Votre rôle ne permet pas cette action.", code: "ROLE_FORBIDDEN" });
      return;
    }
    next();
  };
}
