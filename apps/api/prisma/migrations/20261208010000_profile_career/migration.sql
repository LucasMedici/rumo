-- Career data for the LinkedIn-like profile, the base of the generated resumes. The lists are JSON
-- validated by the contracts: each section of the screen saves its list whole. Only new columns
-- (user_profiles already has RLS enabled); existing data is untouched.

-- AlterTable
ALTER TABLE "user_profiles" ADD COLUMN     "full_name" TEXT,
ADD COLUMN     "headline" TEXT,
ADD COLUMN     "location" TEXT,
ADD COLUMN     "about" TEXT,
ADD COLUMN     "contact" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "experiences" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "education" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "certifications" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "projects" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "languages" JSONB NOT NULL DEFAULT '[]';
