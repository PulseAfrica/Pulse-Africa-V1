ALTER TABLE "studio_users"
  ADD COLUMN IF NOT EXISTS "clerk_user_id" text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'studio_users_clerk_user_id_unique'
      AND conrelid = 'studio_users'::regclass
  ) THEN
    ALTER TABLE "studio_users"
      ADD CONSTRAINT "studio_users_clerk_user_id_unique" UNIQUE ("clerk_user_id");
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "studio_admin_bootstrap" (
  "id" text PRIMARY KEY NOT NULL,
  "clerk_user_id" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "studio_admin_bootstrap_clerk_user_id_unique" UNIQUE ("clerk_user_id")
);