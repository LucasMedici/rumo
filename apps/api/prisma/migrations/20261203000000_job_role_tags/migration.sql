-- Role tags of each job ("ai", "fde"), from the title and the description. Filled for new and updated
-- jobs; existing ones by `pnpm --filter @rumo/api jobs:reprocess`.

-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "role_tags" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateIndex
CREATE INDEX "jobs_role_tags_idx" ON "jobs" USING GIN ("role_tags");

