import { Router, type IRouter } from "express";
import { clerkClient } from "@clerk/express";
import { and, asc, desc, eq, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { db, articlesTable, commentsTable, moderationReportsTable, monetizationPlansTable, showsTable, studioSettingsTable, studioUsersTable, analyticsDailyTable, videosTable } from "@workspace/db";
import {
  CreateStudioArticleBody,
  CreateStudioArticleResponse,
  CreateStudioShowBody,
  CreateStudioShowResponse,
  CreateStudioVideoBody,
  CreateStudioVideoResponse,
  DeleteStudioArticleParams,
  DeleteStudioShowParams,
  DeleteStudioVideoParams,
  GetStudioAnalyticsResponse,
  GetStudioAuthStatusResponse,
  GetStudioLiveResponse,
  GetStudioMonetizationResponse,
  GetStudioSettingsResponse,
  GetStudioSummaryResponse,
  InviteStudioUserBody,
  InviteStudioUserResponse,
  ListModerationReportsResponse,
  ListStudioArticlesResponse,
  ListStudioCommentsResponse,
  ListStudioShowsResponse,
  ListStudioUsersResponse,
  ListStudioVideosResponse,
  UpdateModerationReportBody,
  UpdateModerationReportParams,
  UpdateModerationReportResponse,
  UpdateStudioArticleBody,
  UpdateStudioArticleParams,
  UpdateStudioArticleResponse,
  UpdateStudioCommentBody,
  UpdateStudioCommentParams,
  UpdateStudioCommentResponse,
  UpdateStudioLiveBody,
  UpdateStudioLiveResponse,
  UpdateStudioSettingsBody,
  UpdateStudioSettingsResponse,
  UpdateStudioShowBody,
  UpdateStudioShowParams,
  UpdateStudioShowResponse,
  UpdateStudioUserBody,
  UpdateStudioUserParams,
  UpdateStudioUserResponse,
  UpdateStudioVideoBody,
  UpdateStudioVideoParams,
  UpdateStudioVideoResponse,
} from "@workspace/api-zod";
import { requireClerkIdentity, requireStudioMembership, requireStudioPermission } from "../middlewares/studioAccess";
import { isStudioRole } from "../lib/studioPermissions";
import { sanitizeArticleHtml } from "../lib/sanitizeArticleHtml";

const router: IRouter = Router();

router.use("/studio/auth", (_req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  next();
});

router.get("/studio/auth/status", requireClerkIdentity, async (_req, res): Promise<void> => {
  const clerkUserId = res.locals.clerkUserId as string;
  let [studioUser] = await db
    .select()
    .from(studioUsersTable)
    .where(eq(studioUsersTable.clerkUserId, clerkUserId))
    .limit(1);

  if (!studioUser) {
    try {
      const clerkUser = await clerkClient.users.getUser(clerkUserId);
      const primaryEmail = clerkUser.emailAddresses.find(
        (email) => email.id === clerkUser.primaryEmailAddressId,
      );

      if (primaryEmail?.verification?.status === "verified") {
        const normalizedEmail = primaryEmail.emailAddress.trim().toLowerCase();
        const [pendingInvite] = await db
          .select()
          .from(studioUsersTable)
          .where(
            and(
              eq(studioUsersTable.email, normalizedEmail),
              eq(studioUsersTable.status, "Invitation en attente"),
              isNull(studioUsersTable.clerkUserId),
            ),
          )
          .limit(1);

        if (pendingInvite) {
          [studioUser] = await db
            .update(studioUsersTable)
            .set({ clerkUserId, status: "Actif" })
            .where(
              and(
                eq(studioUsersTable.id, pendingInvite.id),
                eq(studioUsersTable.status, "Invitation en attente"),
                isNull(studioUsersTable.clerkUserId),
              ),
            )
            .returning();
          if (!studioUser) {
            [studioUser] = await db
              .select()
              .from(studioUsersTable)
              .where(eq(studioUsersTable.clerkUserId, clerkUserId))
              .limit(1);
          }
        }
      }
    } catch {
      res.status(503).json({ error: "Le service d’identité est temporairement indisponible." });
      return;
    }
  }

  const isMember = Boolean(
    studioUser &&
      studioUser.status === "Actif" &&
      isStudioRole(studioUser.role),
  );
  res.json(
    GetStudioAuthStatusResponse.parse({
      isMember,
      role: isMember ? studioUser?.role ?? null : null,
    }),
  );
});

// Every remaining Studio API route requires a signed-in, active Studio member.
// Private responses must never be stored by browsers or shared proxies.
router.use(
  "/studio",
  (_req, res, next) => {
    res.setHeader("Cache-Control", "private, no-store");
    next();
  },
  requireStudioMembership,
);

function isoDate(value: Date): string {
  return value.toISOString();
}

function parseDate(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function validHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  );
}

function validEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function relativeTime(value: Date): string {
  const minutes = Math.max(0, Math.floor((Date.now() - value.getTime()) / 60000));
  if (minutes < 1) return "À l'instant";
  if (minutes < 60) return `Il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Il y a ${hours} h`;
  return "Hier";
}

function toArticle(article: typeof articlesTable.$inferSelect) {
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    content: sanitizeArticleHtml(article.content),
    category: article.category,
    author: { name: article.authorName, avatar: article.authorAvatar },
    publishedAt: isoDate(article.publishedAt),
    readTime: article.readTime,
    imageUrl: article.imageUrl,
    isBreaking: article.isBreaking,
    isTrending: article.isTrending,
    views: article.views,
    likes: article.likes,
    commentsCount: article.commentsCount,
  };
}

function articleInput(data: {
  slug: string;
  title: string;
  excerpt: string;
  content?: string | null;
  category: string;
  authorName: string;
  authorAvatar: string;
  publishedAt: string;
  readTime: number;
  imageUrl: string;
  isBreaking: boolean;
  isTrending: boolean;
}) {
  const publishedAt = parseDate(data.publishedAt);
  if (
    !publishedAt ||
    !Number.isInteger(data.readTime) ||
    data.readTime < 1 ||
    !validHttpUrl(data.authorAvatar) ||
    !validHttpUrl(data.imageUrl)
  ) return null;
  return {
    slug: data.slug.trim(),
    title: data.title.trim(),
    excerpt: data.excerpt.trim(),
    content: sanitizeArticleHtml(data.content),
    category: data.category.trim(),
    authorName: data.authorName.trim(),
    authorAvatar: data.authorAvatar.trim(),
    publishedAt,
    readTime: data.readTime,
    imageUrl: data.imageUrl.trim(),
    isBreaking: data.isBreaking,
    isTrending: data.isTrending,
  };
}

function videoInput(data: {
  title: string;
  description: string;
  category: string;
  duration: string;
  thumbnailUrl: string;
  publishedAt: string;
  author: string;
}) {
  const publishedAt = parseDate(data.publishedAt);
  if (!publishedAt || !/^\d{1,2}:\d{2}(:\d{2})?$/.test(data.duration) || !validHttpUrl(data.thumbnailUrl)) return null;
  return {
    title: data.title.trim(),
    description: data.description.trim(),
    category: data.category.trim(),
    duration: data.duration.trim(),
    thumbnailUrl: data.thumbnailUrl.trim(),
    publishedAt,
    author: data.author.trim(),
  };
}

function showInput(data: {
  title: string;
  host: string;
  schedule: string;
  nextEpisode: string;
  coverUrl: string;
  subscribers: number;
  isLive: boolean;
}) {
  const nextEpisode = parseDate(data.nextEpisode);
  if (
    !Number.isInteger(data.subscribers) ||
    data.subscribers < 0 ||
    !nextEpisode ||
    !validHttpUrl(data.coverUrl)
  ) return null;
  return {
    title: data.title.trim(),
    host: data.host.trim(),
    schedule: data.schedule.trim(),
    nextEpisode: isoDate(nextEpisode),
    coverUrl: data.coverUrl.trim(),
    subscribers: data.subscribers,
    isLive: data.isLive,
  };
}

router.get("/studio/summary", requireStudioPermission("dashboard:read"), async (_req, res): Promise<void> => {
  const [{ totalViews }] = await db.select({ totalViews: sql<number>`coalesce(sum(${articlesTable.views}), 0)` }).from(articlesTable);
  const [{ publishedArticles }] = await db.select({ publishedArticles: sql<number>`count(*)` }).from(articlesTable);
  const topArticles = await db.select().from(articlesTable).orderBy(desc(articlesTable.views)).limit(4);
  res.json(GetStudioSummaryResponse.parse({
    totalViews: Number(totalViews),
    premiumSubscribers: 0,
    publishedArticles: Number(publishedArticles),
    recurringRevenueCents: 0,
    daily: [],
    topArticles: topArticles.map(toArticle),
  }));
});

router.get("/studio/articles", requireStudioPermission("article:read"), async (_req, res): Promise<void> => {
  const articles = await db.select().from(articlesTable).orderBy(desc(articlesTable.publishedAt));
  res.json(ListStudioArticlesResponse.parse(articles.map(toArticle)));
});

router.post("/studio/articles", requireStudioPermission("article:write"), async (req, res): Promise<void> => {
  const parsed = CreateStudioArticleBody.safeParse(req.body);
  const input = parsed.success ? articleInput(parsed.data) : null;
  if (!input || !parsed.success || !Object.values(input).every((value) => value !== "")) {
    res.status(400).json({ error: "Les champs de l’article sont invalides." });
    return;
  }
  const [duplicateSlug] = await db.select({ id: articlesTable.id }).from(articlesTable).where(eq(articlesTable.slug, input.slug));
  if (duplicateSlug) {
    res.status(409).json({ error: "Ce slug est déjà utilisé." });
    return;
  }
  try {
    const [article] = await db.insert(articlesTable).values({
      id: `article-${crypto.randomUUID()}`,
      ...input,
    }).returning();
    res.status(201).json(CreateStudioArticleResponse.parse(toArticle(article)));
  } catch (error) {
    if (isUniqueConstraintViolation(error)) {
      res.status(409).json({ error: "Ce slug est déjà utilisé." });
      return;
    }
    throw error;
  }
});

router.patch("/studio/articles/:id", requireStudioPermission("article:write"), async (req, res): Promise<void> => {
  const params = UpdateStudioArticleParams.safeParse(req.params);
  const parsed = UpdateStudioArticleBody.safeParse(req.body);
  const input = parsed.success ? articleInput(parsed.data) : null;
  if (!params.success || !input || !parsed.success || !Object.values(input).every((value) => value !== "")) {
    res.status(400).json({ error: "Les champs de l’article sont invalides." });
    return;
  }
  const [duplicateSlug] = await db.select({ id: articlesTable.id }).from(articlesTable)
    .where(and(eq(articlesTable.slug, input.slug), ne(articlesTable.id, params.data.id)));
  if (duplicateSlug) {
    res.status(409).json({ error: "Ce slug est déjà utilisé." });
    return;
  }
  let article: typeof articlesTable.$inferSelect | undefined;
  try {
    [article] = await db.update(articlesTable).set(input).where(eq(articlesTable.id, params.data.id)).returning();
  } catch (error) {
    if (isUniqueConstraintViolation(error)) {
      res.status(409).json({ error: "Ce slug est déjà utilisé." });
      return;
    }
    throw error;
  }
  if (!article) {
    res.status(404).json({ error: "Article not found" });
    return;
  }
  res.json(UpdateStudioArticleResponse.parse(toArticle(article)));
});

router.delete("/studio/articles/:id", requireStudioPermission("article:delete"), async (req, res): Promise<void> => {
  const params = DeleteStudioArticleParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [article] = await db.delete(articlesTable).where(eq(articlesTable.id, params.data.id)).returning({ id: articlesTable.id });
  if (!article) {
    res.status(404).json({ error: "Article not found" });
    return;
  }
  res.status(204).send();
});

router.get("/studio/videos", requireStudioPermission("video:read"), async (_req, res): Promise<void> => {
  const videos = await db.select().from(videosTable).orderBy(desc(videosTable.publishedAt));
  res.json(ListStudioVideosResponse.parse(videos.map((video) => ({ ...video, publishedAt: isoDate(video.publishedAt) }))));
});

router.post("/studio/videos", requireStudioPermission("video:write"), async (req, res): Promise<void> => {
  const parsed = CreateStudioVideoBody.safeParse(req.body);
  const input = parsed.success ? videoInput(parsed.data) : null;
  if (!input || !parsed.success || !Object.values(input).every((value) => value !== "")) {
    res.status(400).json({ error: "Les champs de la vidéo sont invalides." });
    return;
  }
  const [video] = await db.insert(videosTable).values({ id: `video-${crypto.randomUUID()}`, views: 0, ...input }).returning();
  res.status(201).json(CreateStudioVideoResponse.parse({ ...video, publishedAt: isoDate(video.publishedAt) }));
});

router.patch("/studio/videos/:id", requireStudioPermission("video:write"), async (req, res): Promise<void> => {
  const params = UpdateStudioVideoParams.safeParse(req.params);
  const parsed = UpdateStudioVideoBody.safeParse(req.body);
  const input = parsed.success ? videoInput(parsed.data) : null;
  if (!params.success || !input || !parsed.success || !Object.values(input).every((value) => value !== "")) {
    res.status(400).json({ error: "Les champs de la vidéo sont invalides." });
    return;
  }
  const [video] = await db.update(videosTable).set(input).where(eq(videosTable.id, params.data.id)).returning();
  if (!video) {
    res.status(404).json({ error: "Video not found" });
    return;
  }
  res.json(UpdateStudioVideoResponse.parse({ ...video, publishedAt: isoDate(video.publishedAt) }));
});

router.delete("/studio/videos/:id", requireStudioPermission("video:delete"), async (req, res): Promise<void> => {
  const params = DeleteStudioVideoParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [video] = await db.delete(videosTable).where(eq(videosTable.id, params.data.id)).returning({ id: videosTable.id });
  if (!video) {
    res.status(404).json({ error: "Video not found" });
    return;
  }
  res.status(204).send();
});

router.get("/studio/shows", requireStudioPermission("show:read"), async (_req, res): Promise<void> => {
  const shows = await db.select().from(showsTable).orderBy(asc(showsTable.title));
  res.json(ListStudioShowsResponse.parse(shows));
});

router.post("/studio/shows", requireStudioPermission("show:write"), async (req, res): Promise<void> => {
  const parsed = CreateStudioShowBody.safeParse(req.body);
  const input = parsed.success ? showInput(parsed.data) : null;
  if (!input || !parsed.success || !Object.values(input).every((value) => value !== "")) {
    res.status(400).json({ error: "Les champs de l’émission sont invalides." });
    return;
  }
  const [show] = await db.insert(showsTable).values({ id: `show-${crypto.randomUUID()}`, ...input }).returning();
  res.status(201).json(CreateStudioShowResponse.parse(show));
});

router.patch("/studio/shows/:id", requireStudioPermission("show:write"), async (req, res): Promise<void> => {
  const params = UpdateStudioShowParams.safeParse(req.params);
  const parsed = UpdateStudioShowBody.safeParse(req.body);
  const input = parsed.success ? showInput(parsed.data) : null;
  if (!params.success || !input || !parsed.success || !Object.values(input).every((value) => value !== "")) {
    res.status(400).json({ error: "Les champs de l’émission sont invalides." });
    return;
  }
  const [show] = await db.update(showsTable).set(input).where(eq(showsTable.id, params.data.id)).returning();
  if (!show) {
    res.status(404).json({ error: "Show not found" });
    return;
  }
  res.json(UpdateStudioShowResponse.parse(show));
});

router.delete("/studio/shows/:id", requireStudioPermission("show:delete"), async (req, res): Promise<void> => {
  const params = DeleteStudioShowParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [show] = await db.delete(showsTable).where(eq(showsTable.id, params.data.id)).returning({ id: showsTable.id });
  if (!show) {
    res.status(404).json({ error: "Show not found" });
    return;
  }
  res.status(204).send();
});

router.get("/studio/comments", requireStudioPermission("comment:read"), async (_req, res): Promise<void> => {
  const comments = await db.select({
    id: commentsTable.id,
    articleId: commentsTable.articleId,
    articleTitle: articlesTable.title,
    user: commentsTable.userName,
    avatar: commentsTable.avatar,
    text: commentsTable.text,
    createdAt: commentsTable.createdAt,
    status: commentsTable.status,
  }).from(commentsTable).innerJoin(articlesTable, eq(commentsTable.articleId, articlesTable.id)).orderBy(desc(commentsTable.createdAt));
  res.json(ListStudioCommentsResponse.parse(comments.map((comment) => ({
    ...comment,
    time: relativeTime(comment.createdAt),
  }))));
});

router.patch("/studio/comments/:id", requireStudioPermission("comment:moderate"), async (req, res): Promise<void> => {
  const params = UpdateStudioCommentParams.safeParse(req.params);
  const body = UpdateStudioCommentBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Statut de commentaire invalide." });
    return;
  }
  const [comment] = await db.update(commentsTable).set({ status: body.data.status }).where(eq(commentsTable.id, params.data.id)).returning();
  if (!comment) {
    res.status(404).json({ error: "Comment not found" });
    return;
  }
  const [article] = await db.select({ title: articlesTable.title }).from(articlesTable).where(eq(articlesTable.id, comment.articleId));
  res.json(UpdateStudioCommentResponse.parse({
    id: comment.id,
    articleId: comment.articleId,
    articleTitle: article?.title ?? "Article supprimé",
    user: comment.userName,
    avatar: comment.avatar,
    text: comment.text,
    time: relativeTime(comment.createdAt),
    status: comment.status,
  }));
});

router.get("/studio/users", requireStudioPermission("users:read"), async (_req, res): Promise<void> => {
  const users = await db.select().from(studioUsersTable).orderBy(desc(studioUsersTable.joinedAt));
  res.json(ListStudioUsersResponse.parse(users.map((user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    joined: isoDate(user.joinedAt),
  }))));
});

router.post("/studio/users", requireStudioPermission("users:manage"), async (req, res): Promise<void> => {
  const parsed = InviteStudioUserBody.safeParse(req.body);
  if (
    !parsed.success ||
    !parsed.data.name.trim() ||
    !parsed.data.email.trim() ||
    !validEmail(parsed.data.email.trim()) ||
    !isStudioRole(parsed.data.role)
  ) {
    res.status(400).json({ error: "Nom, email et rôle sont requis." });
    return;
  }
  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const [duplicateEmail] = await db.select({ id: studioUsersTable.id }).from(studioUsersTable).where(eq(studioUsersTable.email, normalizedEmail));
  if (duplicateEmail) {
    res.status(409).json({ error: "Cette adresse e-mail est déjà enregistrée." });
    return;
  }

  let invitationId: string | undefined;
  let user: typeof studioUsersTable.$inferSelect | undefined;
  try {
    const invitation = await clerkClient.invitations.createInvitation({
      emailAddress: normalizedEmail,
      publicMetadata: { studioRole: parsed.data.role },
    });
    invitationId = invitation.id;
    [user] = await db.insert(studioUsersTable).values({
      id: `user-${crypto.randomUUID()}`,
      name: parsed.data.name.trim(),
      email: normalizedEmail,
      role: parsed.data.role,
      status: "Invitation en attente",
    }).returning();
  } catch {
    if (invitationId) {
      try {
        await clerkClient.invitations.revokeInvitation(invitationId);
      } catch {
        req.log.warn("Could not revoke an invitation after a Studio record write failed");
      }
    }
    req.log.warn("Studio invitation could not be completed");
    res.status(502).json({ error: "L’invitation n’a pas pu être envoyée. Aucun accès n’a été accordé." });
    return;
  }

  if (!user) {
    res.status(502).json({ error: "L’invitation n’a pas pu être enregistrée." });
    return;
  }
  res.status(201).json(InviteStudioUserResponse.parse({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    joined: isoDate(user.joinedAt),
  }));
});

router.patch("/studio/users/:id", requireStudioPermission("users:manage"), async (req, res): Promise<void> => {
  const params = UpdateStudioUserParams.safeParse(req.params);
  const body = UpdateStudioUserBody.safeParse(req.body);
  if (
    !params.success ||
    !body.success ||
    !Object.keys(body.data).length ||
    (body.data.role !== undefined && !isStudioRole(body.data.role)) ||
    (body.data.status !== undefined && !["Actif", "Suspendu"].includes(body.data.status))
  ) {
    res.status(400).json({ error: "Rôle ou statut invalide." });
    return;
  }

  let lastAdminConflict = false;
  const user = await db.transaction(async (tx) => {
    // Serialize administrator changes so two concurrent edits cannot disable
    // every active administrator at once.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(7329012)`);
    const [existing] = await tx
      .select()
      .from(studioUsersTable)
      .where(eq(studioUsersTable.id, params.data.id))
      .limit(1);
    if (!existing) return undefined;

    const removesAdminAccess =
      existing.role === "Administrateur" &&
      existing.status === "Actif" &&
      (body.data.role !== undefined && body.data.role !== "Administrateur" ||
        body.data.status !== undefined && body.data.status !== "Actif");
    if (removesAdminAccess) {
      const [{ count }] = await tx
        .select({ count: sql<number>`count(*)` })
        .from(studioUsersTable)
        .where(
          and(
            eq(studioUsersTable.role, "Administrateur"),
            eq(studioUsersTable.status, "Actif"),
            isNotNull(studioUsersTable.clerkUserId),
          ),
        );
      if (Number(count) <= 1) {
        lastAdminConflict = true;
        return existing;
      }
    }

    const [updated] = await tx
      .update(studioUsersTable)
      .set(body.data)
      .where(eq(studioUsersTable.id, params.data.id))
      .returning();
    return updated;
  });

  if (lastAdminConflict) {
    res.status(409).json({ error: "Le dernier administrateur actif ne peut pas être désactivé ou rétrogradé." });
    return;
  }
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json(UpdateStudioUserResponse.parse({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    joined: isoDate(user.joinedAt),
  }));
});

router.get("/studio/moderation/reports", requireStudioPermission("report:read"), async (_req, res): Promise<void> => {
  const reports = await db.select().from(moderationReportsTable).orderBy(desc(moderationReportsTable.createdAt));
  res.json(ListModerationReportsResponse.parse(reports.map((report) => ({ ...report, createdAt: isoDate(report.createdAt) }))));
});

router.patch("/studio/moderation/reports/:id", requireStudioPermission("report:moderate"), async (req, res): Promise<void> => {
  const params = UpdateModerationReportParams.safeParse(req.params);
  const body = UpdateModerationReportBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Statut de signalement invalide." });
    return;
  }
  const [report] = await db.update(moderationReportsTable).set({ status: body.data.status }).where(eq(moderationReportsTable.id, params.data.id)).returning();
  if (!report) {
    res.status(404).json({ error: "Report not found" });
    return;
  }
  res.json(UpdateModerationReportResponse.parse({ ...report, createdAt: isoDate(report.createdAt) }));
});

router.get("/studio/analytics", requireStudioPermission("analytics:read"), async (_req, res): Promise<void> => {
  const storedPoints = await db.select().from(analyticsDailyTable).orderBy(asc(analyticsDailyTable.day));
  const daily = storedPoints.filter(({ day }) => /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)));
  const [{ views }] = await db.select({ views: sql<number>`coalesce(sum(${articlesTable.views}), 0)` }).from(articlesTable);
  res.json(GetStudioAnalyticsResponse.parse({
    visitors: daily.reduce((sum, point) => sum + point.visitors, 0),
    views: Number(views) + daily.reduce((sum, point) => sum + point.views, 0),
    averageDuration: "—",
    activeCountries: 0,
    daily: daily.map((point) => ({ name: point.day, visitors: point.visitors, views: point.views })),
    trafficSources: [],
    geography: [],
  }));
});

router.get("/studio/monetization", requireStudioPermission("monetization:read"), async (_req, res): Promise<void> => {
  const plans = await db.select().from(monetizationPlansTable).orderBy(asc(monetizationPlansTable.priceCents));
  res.json(GetStudioMonetizationResponse.parse({
    recurringRevenueCents: 0,
    premiumSubscribers: 0,
    conversionRate: 0,
    plans: plans.map((plan) => ({
      id: plan.id,
      name: plan.name,
      priceCents: plan.priceCents,
      currency: plan.currency,
      description: plan.description,
      features: JSON.parse(plan.features) as string[],
      isActive: plan.isActive === 1,
    })),
  }));
});

function settingsResponse(values: Record<string, string>) {
  return {
    siteName: values.siteName ?? "Pulse Africa",
    siteLanguage: values.siteLanguage ?? "Français",
    siteDescription: values.siteDescription ?? "",
    editorialEmail: values.editorialEmail ?? "",
    dailyDigest: values.dailyDigest === "true",
    moderationAlerts: values.moderationAlerts === "true",
    weeklyAnalytics: values.weeklyAnalytics === "true",
  };
}

router.get("/studio/settings", requireStudioPermission("settings:read"), async (_req, res): Promise<void> => {
  const settings = await db.select().from(studioSettingsTable);
  const values = Object.fromEntries(settings.map((setting) => [setting.key, setting.value]));
  res.json(GetStudioSettingsResponse.parse(settingsResponse(values)));
});

router.patch("/studio/settings", requireStudioPermission("settings:write"), async (req, res): Promise<void> => {
  const parsed = UpdateStudioSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Paramètres invalides." });
    return;
  }
  const values = {
    siteName: parsed.data.siteName,
    siteLanguage: parsed.data.siteLanguage,
    siteDescription: parsed.data.siteDescription,
    editorialEmail: parsed.data.editorialEmail,
    dailyDigest: String(parsed.data.dailyDigest),
    moderationAlerts: String(parsed.data.moderationAlerts),
    weeklyAnalytics: String(parsed.data.weeklyAnalytics),
  };
  await db.transaction(async (tx) => {
    for (const [key, value] of Object.entries(values)) {
      await tx.insert(studioSettingsTable).values({ key, value }).onConflictDoUpdate({ target: studioSettingsTable.key, set: { value, updatedAt: new Date() } });
    }
  });
  res.json(UpdateStudioSettingsResponse.parse(parsed.data));
});

router.get("/studio/live", requireStudioPermission("live:read"), async (_req, res): Promise<void> => {
  const shows = await db.select().from(showsTable).orderBy(asc(showsTable.title));
  const currentShow = shows.find((show) => show.isLive);
  res.json(GetStudioLiveResponse.parse({
    isLive: Boolean(currentShow),
    viewers: 0,
    currentShow,
    upcoming: shows.filter((show) => !show.isLive).slice(0, 3),
  }));
});

router.patch("/studio/live", requireStudioPermission("live:manage"), async (req, res): Promise<void> => {
  const parsed = UpdateStudioLiveBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "État Live invalide." });
    return;
  }
  const shows = await db.select().from(showsTable).orderBy(asc(showsTable.title));
  const selectedId = parsed.data.showId ?? shows.find((show) => show.isLive)?.id ?? shows[0]?.id;
  if (parsed.data.isLive && !selectedId) {
    res.status(400).json({ error: "Aucune émission disponible pour démarrer le direct." });
    return;
  }
  await db.transaction(async (tx) => {
    await tx.update(showsTable).set({ isLive: false });
    if (parsed.data.isLive && selectedId) {
      await tx.update(showsTable).set({ isLive: true }).where(eq(showsTable.id, selectedId));
    }
  });
  const updatedShows = await db.select().from(showsTable).orderBy(asc(showsTable.title));
  const currentShow = updatedShows.find((show) => show.isLive);
  res.json(UpdateStudioLiveResponse.parse({
    isLive: Boolean(currentShow),
    viewers: 0,
    currentShow,
    upcoming: updatedShows.filter((show) => !show.isLive).slice(0, 3),
  }));
});

export default router;