-- SeedData: two Brazilian tech companies on Greenhouse, from the facul.dev list (checked 2026-12-09:
-- XP Inc. with 107 open jobs, Wildlife Studios with 12, all in Brazil). Catalog boards start active
-- for every user (CompanyBoardsService.ensureDefaults).
INSERT INTO "company_boards" ("id", "provider", "slug", "name", "country_code", "origin", "updated_at") VALUES
  (gen_random_uuid(), 'greenhouse', 'xpinc', 'XP Inc.', 'BR', 'catalog', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'greenhouse', 'wildlifestudios', 'Wildlife Studios', 'BR', 'catalog', CURRENT_TIMESTAMP)
ON CONFLICT ("provider", "slug") DO NOTHING;
