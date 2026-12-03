-- The AI/FDE role tags were dropped by the user's decision (2026-12-03): jobs are shown as they are.

-- DropIndex
DROP INDEX "jobs_role_tags_idx";

-- AlterTable
ALTER TABLE "jobs" DROP COLUMN "role_tags";

