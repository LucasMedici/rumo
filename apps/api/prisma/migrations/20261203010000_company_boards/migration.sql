-- Company career sites move from a fixed list in the code to the database: a global table of boards
-- (provider + slug) and each user's choice (active, suggested, ignored). New boards come from links
-- the user pastes and from the "Who is hiring" threads of Hacker News.

-- CreateEnum
CREATE TYPE "company_board_origin" AS ENUM ('catalog', 'hacker_news', 'user');

-- CreateEnum
CREATE TYPE "company_board_status" AS ENUM ('suggested', 'active', 'ignored');

-- CreateTable
CREATE TABLE "company_boards" (
    "id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "country_code" CHAR(2),
    "origin" "company_board_origin" NOT NULL,
    "open_jobs" INTEGER,
    "last_checked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "company_boards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_company_boards" (
    "user_id" UUID NOT NULL,
    "board_id" UUID NOT NULL,
    "status" "company_board_status" NOT NULL,
    "matching_jobs" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "user_company_boards_pkey" PRIMARY KEY ("user_id","board_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "company_boards_provider_slug_key" ON "company_boards"("provider", "slug");

-- CreateIndex
CREATE INDEX "user_company_boards_board_id_idx" ON "user_company_boards"("board_id");

-- AddForeignKey
ALTER TABLE "user_company_boards" ADD CONSTRAINT "user_company_boards_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_company_boards" ADD CONSTRAINT "user_company_boards_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "company_boards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "company_boards" ADD CONSTRAINT "company_boards_provider_check" CHECK ("provider" IN ('greenhouse', 'lever', 'ashby'));

ALTER TABLE "company_boards" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_company_boards" ENABLE ROW LEVEL SECURITY;

-- SeedData: the 14 boards of the previous fixed list (checked 2026-11-29).
INSERT INTO "company_boards" ("id", "provider", "slug", "name", "country_code", "origin", "updated_at") VALUES
  (gen_random_uuid(), 'ashby', 'openai', 'OpenAI', NULL, 'catalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'greenhouse', 'anthropic', 'Anthropic', NULL, 'catalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'greenhouse', 'databricks', 'Databricks', NULL, 'catalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'lever', 'palantir', 'Palantir', NULL, 'catalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'ashby', 'cognition', 'Cognition', NULL, 'catalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'ashby', 'decagon', 'Decagon', NULL, 'catalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'greenhouse', 'gleanwork', 'Glean', NULL, 'catalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'greenhouse', 'scaleai', 'Scale AI', NULL, 'catalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'ashby', 'cohere', 'Cohere', NULL, 'catalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'ashby', 'nubank', 'Nubank', 'BR', 'catalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'greenhouse', 'stone', 'Stone', 'BR', 'catalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'greenhouse', 'quintoandar', 'QuintoAndar', 'BR', 'catalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'greenhouse', 'ebanx', 'EBANX', 'BR', 'catalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'greenhouse', 'vtex', 'VTEX', 'BR', 'catalog', CURRENT_TIMESTAMP);

-- Every existing user keeps them as active (they were all available before).
INSERT INTO "user_company_boards" ("user_id", "board_id", "status", "updated_at")
SELECT u."id", b."id", 'active', CURRENT_TIMESTAMP FROM "users" u CROSS JOIN "company_boards" b;
