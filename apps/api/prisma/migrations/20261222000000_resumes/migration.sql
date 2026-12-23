-- Resumes tailored to a job (generated with the user's own AI key) and the prices of the chosen
-- model, typed by the user, so each resume shows what it cost.


-- CreateEnum
CREATE TYPE "resume_language" AS ENUM ('pt', 'en');

-- AlterTable
ALTER TABLE "user_ai_connections" ADD COLUMN     "input_price" DOUBLE PRECISION,
ADD COLUMN     "output_price" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "resumes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "job_id" UUID,
    "job_title" TEXT NOT NULL,
    "company_name" TEXT NOT NULL,
    "language" "resume_language" NOT NULL,
    "content" JSONB NOT NULL,
    "notes" JSONB NOT NULL DEFAULT '[]',
    "corrections" JSONB NOT NULL DEFAULT '[]',
    "provider" "ai_provider" NOT NULL,
    "model" TEXT NOT NULL,
    "input_tokens" INTEGER NOT NULL,
    "output_tokens" INTEGER NOT NULL,
    "cost_usd" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resumes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "resumes_user_id_created_at_idx" ON "resumes"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "resumes_job_id_idx" ON "resumes"("job_id");

-- AddForeignKey
ALTER TABLE "resumes" ADD CONSTRAINT "resumes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resumes" ADD CONSTRAINT "resumes_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- RLS without policies: anon/authenticated can't read it (isolation is done by the API).
ALTER TABLE "resumes" ENABLE ROW LEVEL SECURITY;
