-- Saved searches become source-independent: common criteria + a list of sources. Existing rows are
-- renamed and converted (no data loss); runs now belong to a batch (one click on "Buscar vagas").

-- AlterEnum (the new value is not used in this migration)
ALTER TYPE "ingestion_run_status" ADD VALUE 'skipped';

-- ─── source_feeds → searches ─────────────────────────────────────────────────────────────
ALTER TABLE "source_feeds" RENAME TO "searches";
ALTER TABLE "searches" RENAME CONSTRAINT "source_feeds_pkey" TO "searches_pkey";
ALTER TABLE "searches" RENAME CONSTRAINT "source_feeds_user_id_fkey" TO "searches_user_id_fkey";
ALTER INDEX "source_feeds_user_id_idx" RENAME TO "searches_user_id_idx";

ALTER TABLE "searches"
  ADD COLUMN "criteria" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "sources" JSONB NOT NULL DEFAULT '[]';

-- Remotive: its search term becomes a title term. GitHub: keywords become title terms and the
-- repository becomes the source option.
UPDATE "searches" SET
  "criteria" = jsonb_build_object(
    'includeTerms', CASE
      WHEN "source_key" = 'remotive' AND coalesce("config"->>'search', '') <> ''
        THEN jsonb_build_array("config"->>'search')
      WHEN "source_key" = 'github-issues' THEN coalesce("config"->'keywords', '[]'::jsonb)
      ELSE '[]'::jsonb
    END,
    'excludeTerms', '[]'::jsonb,
    'seniorities', '[]'::jsonb,
    'locations', '[]'::jsonb,
    'workModes', '[]'::jsonb
  ),
  "sources" = CASE
    WHEN "source_key" = 'github-issues' THEN jsonb_build_array(jsonb_build_object(
      'key', 'github-issues',
      'options', jsonb_build_object('repos', jsonb_build_array("config"->>'repo'))
    ))
    ELSE jsonb_build_array(jsonb_build_object('key', "source_key"))
  END;

ALTER TABLE "searches"
  DROP CONSTRAINT "source_feeds_source_key_fkey",
  DROP COLUMN "source_key",
  DROP COLUMN "config",
  ALTER COLUMN "criteria" DROP DEFAULT,
  ALTER COLUMN "sources" DROP DEFAULT;

-- ─── feed_jobs → search_jobs ─────────────────────────────────────────────────────────────
ALTER TABLE "feed_jobs" RENAME TO "search_jobs";
ALTER TABLE "search_jobs" RENAME COLUMN "feed_id" TO "search_id";
ALTER TABLE "search_jobs" RENAME CONSTRAINT "feed_jobs_pkey" TO "search_jobs_pkey";
ALTER TABLE "search_jobs" RENAME CONSTRAINT "feed_jobs_feed_id_fkey" TO "search_jobs_search_id_fkey";
ALTER TABLE "search_jobs" RENAME CONSTRAINT "feed_jobs_job_id_fkey" TO "search_jobs_job_id_fkey";
ALTER INDEX "feed_jobs_job_id_idx" RENAME TO "search_jobs_job_id_idx";

-- ─── search_batches (new) ────────────────────────────────────────────────────────────────
CREATE TABLE "search_batches" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "search_ids" UUID[],
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ(6),

    CONSTRAINT "search_batches_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "search_batches_user_id_started_at_idx" ON "search_batches"("user_id", "started_at" DESC);
ALTER TABLE "search_batches" ADD CONSTRAINT "search_batches_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- One batch in progress per user (a second click while running → 409).
CREATE UNIQUE INDEX "search_batches_one_running_per_user" ON "search_batches"("user_id") WHERE "finished_at" IS NULL;

ALTER TABLE "search_batches" ENABLE ROW LEVEL SECURITY;

-- ─── ingestion_runs: one source within a batch ───────────────────────────────────────────
-- The 3 runs of the old model (one per feed) don't map to batches: they are only history.
DELETE FROM "ingestion_runs";

DROP INDEX "ingestion_runs_one_running_per_feed";
DROP INDEX "ingestion_runs_feed_id_started_at_idx";
ALTER TABLE "ingestion_runs" DROP CONSTRAINT "ingestion_runs_feed_id_fkey";

ALTER TABLE "ingestion_runs" DROP COLUMN "feed_id",
ADD COLUMN     "batch_id" UUID NOT NULL,
ADD COLUMN     "next_run_at" TIMESTAMPTZ(6),
ADD COLUMN     "processed" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "source_key" TEXT NOT NULL,
ADD COLUMN     "stage" TEXT;

CREATE INDEX "ingestion_runs_batch_id_idx" ON "ingestion_runs"("batch_id");
CREATE INDEX "ingestion_runs_source_key_started_at_idx" ON "ingestion_runs"("source_key", "started_at" DESC);
ALTER TABLE "ingestion_runs" ADD CONSTRAINT "ingestion_runs_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "search_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ingestion_runs" ADD CONSTRAINT "ingestion_runs_source_key_fkey" FOREIGN KEY ("source_key") REFERENCES "job_sources"("key") ON DELETE RESTRICT ON UPDATE CASCADE;
