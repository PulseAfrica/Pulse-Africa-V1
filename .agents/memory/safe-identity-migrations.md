---
name: Safe identity migrations
description: Preserve existing PostgreSQL rows when adding nullable unique identity fields.
---

When a populated table needs a nullable unique external identity field, prefer an explicit additive migration over accepting a schema-push truncation prompt. Adding a nullable column and its unique constraint preserves legacy rows because their identity remains `NULL`; keep the operation idempotent and verify the schema is aligned afterward.

**Why:** Drizzle's push flow prompted to truncate the five existing Studio user rows while adding a nullable unique Clerk identity field, even though those rows could safely remain unlinked.

**How to apply:** Inspect any proposed destructive schema-push operation. If existing records need to remain, write and apply a minimal additive migration, then run schema push only as a no-change verification.
