import { randomUUID } from "node:crypto";
import { clerkClient } from "@clerk/express";
import { eq } from "drizzle-orm";
import { db, articlesTable, showsTable, studioUsersTable, videosTable } from "@workspace/db";
import { logger } from "../lib/logger";

const baseUrl = process.env.STUDIO_AUTH_SMOKE_BASE_URL ?? "http://127.0.0.1:80";
const smokeId = randomUUID();
const articleSlug = `studio-auth-smoke-${smokeId}`;
const videoTitle = `Studio auth smoke video ${smokeId}`;
const showTitle = `Studio auth smoke show ${smokeId}`;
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

  for (const path of [
    "/api/healthz",
    "/api/content/articles",
    "/api/content/videos",
    "/api/content/shows",
  ]) {
    assertStatus(await request(path), 200, `Public endpoint regression (${path})`);
  }

  const anonymousStudioResponse = await request("/api/studio/summary");
  assertStatus(anonymousStudioResponse, 401, "Unauthenticated Studio denial");
  if (!anonymousStudioResponse.headers.get("cache-control")?.includes("no-store")) {
    throw new Error("Private Studio responses must not be cacheable.");
  }
  assertStatus(await request("/api/studio/articles"), 401, "Anonymous Studio content denial");
  assertStatus(
    await request("/api/studio/articles", undefined, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "must not persist" }),
    }),
    401,
    "Anonymous Studio mutation denial",
  );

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
  if (!firstSessionCheck.headers.get("cache-control")?.includes("no-store")) {
    throw new Error("Studio auth status must not be cacheable.");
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
  assertStatus(await request("/api/studio/monetization", jwt), 403, "Role-based monetization denial");
  assertStatus(
    await request("/api/studio/shows", jwt, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Denied test show",
        host: "Pulse Africa",
        schedule: "Test",
        nextEpisode: new Date().toISOString(),
        coverUrl: "https://example.com/cover.jpg",
        subscribers: 0,
        isLive: false,
      }),
    }),
    403,
    "Role-based show creation denial",
  );
  assertStatus(
    await request("/api/studio/articles", jwt, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "" }),
    }),
    400,
    "Invalid article body validation",
  );

  await db
    .update(studioUsersTable)
    .set({ role: "Éditeur" })
    .where(eq(studioUsersTable.id, createdMemberId));

  const articleBodies = [
    {
      slug: articleSlug,
      title: "Smoke article",
      excerpt: "Temporary article for API verification.",
      content: '<p>Contenu sûr</p><script>alert("x")</script>',
      category: "Test",
      authorName: "Pulse Africa test",
      authorAvatar: "https://example.com/avatar.jpg",
      publishedAt: new Date().toISOString(),
      readTime: 2,
      imageUrl: "https://example.com/article.jpg",
      isBreaking: false,
      isTrending: false,
    },
    {
      slug: articleSlug,
      title: "Concurrent smoke article",
      excerpt: "Second request should conflict.",
      content: "<p>Test</p>",
      category: "Test",
      authorName: "Pulse Africa test",
      authorAvatar: "https://example.com/avatar.jpg",
      publishedAt: new Date().toISOString(),
      readTime: 2,
      imageUrl: "https://example.com/article.jpg",
      isBreaking: false,
      isTrending: false,
    },
  ];
  const concurrentArticleResponses = await Promise.all(
    articleBodies.map((body) =>
      request("/api/studio/articles", jwt, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    ),
  );
  const articleStatuses = concurrentArticleResponses.map((response) => response.status).sort();
  if (articleStatuses[0] !== 201 || articleStatuses[1] !== 409) {
    throw new Error(`Concurrent article creation expected one 201 and one 409, received ${articleStatuses.join(", ")}.`);
  }
  const createdArticle = await concurrentArticleResponses[0]?.status === 201
    ? await concurrentArticleResponses[0].json() as { id: string; content: string | null }
    : await concurrentArticleResponses[1]?.json() as { id: string; content: string | null };
  if (!createdArticle?.id || createdArticle.content?.includes("<script")) {
    throw new Error("Article creation did not return a sanitized persisted record.");
  }

  const listedArticles = await request("/api/studio/articles", jwt);
  assertStatus(listedArticles, 200, "Editor can list articles");
  const articleList = await listedArticles.json() as Array<{ id: string; slug: string }>;
  if (!articleList.some((article) => article.id === createdArticle.id && article.slug === articleSlug)) {
    throw new Error("Created article was not persisted in the Studio list.");
  }
  const publicArticleResponse = await request(`/api/content/articles/${articleSlug}`);
  assertStatus(publicArticleResponse, 200, "Public article API regression");
  const publicArticle = await publicArticleResponse.json() as { content: string | null };
  if (publicArticle.content?.includes("<script")) {
    throw new Error("Public article endpoint returned unsanitized HTML.");
  }
  const updatedArticleResponse = await request(`/api/studio/articles/${createdArticle.id}`, jwt, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...articleBodies[0], title: "Updated smoke article" }),
  });
  assertStatus(updatedArticleResponse, 200, "Editor can update articles");
  await db
    .update(studioUsersTable)
    .set({ role: "Journaliste" })
    .where(eq(studioUsersTable.id, createdMemberId));
  assertStatus(
    await request(`/api/studio/articles/${createdArticle.id}`, jwt, { method: "DELETE" }),
    403,
    "Journalist cannot delete articles",
  );
  await db
    .update(studioUsersTable)
    .set({ role: "Éditeur" })
    .where(eq(studioUsersTable.id, createdMemberId));
  assertStatus(
    await request(`/api/studio/articles/${createdArticle.id}`, jwt, { method: "DELETE" }),
    204,
    "Editor can delete articles",
  );

  const videoInput = {
    title: videoTitle,
    description: "Temporary video for API verification.",
    category: "Test",
    duration: "12:34",
    thumbnailUrl: "https://example.com/video.jpg",
    publishedAt: new Date().toISOString(),
    author: "Pulse Africa test",
  };
  const createVideoResponse = await request("/api/studio/videos", jwt, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(videoInput),
  });
  assertStatus(createVideoResponse, 201, "Editor can create videos");
  const createdVideo = await createVideoResponse.json() as { id: string };
  assertStatus(await request("/api/content/videos"), 200, "Public videos remain available after Studio writes");
  assertStatus(await request(`/api/studio/videos/${createdVideo.id}`, jwt, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...videoInput, title: `${videoTitle} updated` }),
  }), 200, "Editor can update videos");
  assertStatus(await request(`/api/studio/videos/${createdVideo.id}`, jwt, { method: "DELETE" }), 204, "Editor can delete videos");

  const showInput = {
    title: showTitle,
    host: "Pulse Africa test",
    schedule: "Test schedule",
    nextEpisode: new Date().toISOString(),
    coverUrl: "https://example.com/show.jpg",
    subscribers: 0,
    isLive: false,
  };
  const createShowResponse = await request("/api/studio/shows", jwt, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(showInput),
  });
  assertStatus(createShowResponse, 201, "Editor can create shows");
  const createdShow = await createShowResponse.json() as { id: string };
  assertStatus(await request("/api/content/shows"), 200, "Public shows remain available after Studio writes");
  assertStatus(await request(`/api/studio/shows/${createdShow.id}`, jwt, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...showInput, title: `${showTitle} updated` }),
  }), 200, "Editor can update shows");
  assertStatus(await request(`/api/studio/shows/${createdShow.id}`, jwt, { method: "DELETE" }), 204, "Editor can delete shows");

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
    "Studio auth smoke checks passed: public API, cache headers, anonymous and role denial, persistence, CRUD, sanitization, administrator access and session revocation.",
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
    try {
      await db.delete(articlesTable).where(eq(articlesTable.slug, articleSlug));
      await db.delete(videosTable).where(eq(videosTable.title, videoTitle));
      await db.delete(showsTable).where(eq(showsTable.title, showTitle));
    } catch (error) {
      process.exitCode = 1;
      logger.error(
        { errorType: error instanceof Error ? error.name : "UnknownError" },
        "Temporary Studio content cleanup did not complete.",
      );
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
