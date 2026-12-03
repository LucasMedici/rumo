-- Technologies each job asks for (slugs of the skill catalog in packages/contracts), extracted from
-- the title and the description. Filled for new and updated jobs; existing ones are filled by
-- `pnpm --filter @rumo/api jobs:extract-skills` (also run it after the catalog changes).
ALTER TABLE "jobs" ADD COLUMN     "skills" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- "Descobrir" filters by technology (array containment).
CREATE INDEX "jobs_skills_idx" ON "jobs" USING GIN ("skills");
