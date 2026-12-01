-- Application tracking: the status of each job in the user's list ("Minhas vagas"), notes, the date
-- the user applied and the history of status changes. Existing rows start as "saved".

-- CreateEnum
CREATE TYPE "application_status" AS ENUM ('saved', 'applied', 'interviewing', 'offer', 'rejected', 'withdrawn');

-- AlterTable
ALTER TABLE "user_jobs" ADD COLUMN     "applied_at" TIMESTAMPTZ(6),
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "status" "application_status" NOT NULL DEFAULT 'saved',
ADD COLUMN     "status_changed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- The jobs already in a list: "saved" since they were added.
UPDATE "user_jobs" SET "status_changed_at" = "created_at";

-- CreateTable
CREATE TABLE "application_events" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "from_status" "application_status",
    "to_status" "application_status" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "application_events_user_id_job_id_created_at_idx" ON "application_events"("user_id", "job_id", "created_at");

-- AddForeignKey (the history goes with the job when it leaves the list)
ALTER TABLE "application_events" ADD CONSTRAINT "application_events_user_id_job_id_fkey" FOREIGN KEY ("user_id", "job_id") REFERENCES "user_jobs"("user_id", "job_id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "application_events" ENABLE ROW LEVEL SECURITY;

-- The history of the jobs already in a list starts when they were added.
INSERT INTO "application_events" ("id", "user_id", "job_id", "from_status", "to_status", "created_at")
SELECT gen_random_uuid(), "user_id", "job_id", NULL, 'saved', "created_at" FROM "user_jobs";
