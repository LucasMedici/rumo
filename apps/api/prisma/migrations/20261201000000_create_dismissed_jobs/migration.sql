-- Jobs a user dismissed in "Descobrir" ("not interested"): hidden there even when the searches
-- find them again. Removed with the job (the retention may still remove dismissed jobs).
CREATE TABLE "dismissed_jobs" (
    "user_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dismissed_jobs_pkey" PRIMARY KEY ("user_id","job_id")
);

CREATE INDEX "dismissed_jobs_job_id_idx" ON "dismissed_jobs"("job_id");

ALTER TABLE "dismissed_jobs" ADD CONSTRAINT "dismissed_jobs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "dismissed_jobs" ADD CONSTRAINT "dismissed_jobs_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "dismissed_jobs" ENABLE ROW LEVEL SECURITY;
