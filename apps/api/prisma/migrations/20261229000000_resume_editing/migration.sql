-- Resumes can be edited and finalized. Only adds nullable columns: the saved resumes stay as they
-- are, as drafts that were never edited.

-- AlterTable
ALTER TABLE "resumes" ADD COLUMN     "finalized_at" TIMESTAMPTZ(6),
ADD COLUMN     "original_content" JSONB;
