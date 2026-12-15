-- The users' own AI API keys (resumes are generated with them), one per platform. The key is
-- encrypted by the API (AES-256-GCM) before it gets here; only its start and end are readable.

-- CreateEnum
CREATE TYPE "ai_provider" AS ENUM ('openai');

-- CreateTable
CREATE TABLE "user_ai_connections" (
    "user_id" UUID NOT NULL,
    "provider" "ai_provider" NOT NULL,
    "encrypted_key" TEXT NOT NULL,
    "key_hint" TEXT NOT NULL,
    "model" TEXT,
    "verified_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "user_ai_connections_pkey" PRIMARY KEY ("user_id","provider")
);

-- AddForeignKey
ALTER TABLE "user_ai_connections" ADD CONSTRAINT "user_ai_connections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS without policies: anon/authenticated can't read it (isolation is done by the API).
ALTER TABLE "user_ai_connections" ENABLE ROW LEVEL SECURITY;
