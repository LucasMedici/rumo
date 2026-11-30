-- Jobs can carry the date the source stops listing them (Himalayas: `expiryDate`). Its terms ask to
-- remove jobs once they expire: "Descobrir" hides them and the retention removes them.
ALTER TABLE "jobs" ADD COLUMN "expires_at" TIMESTAMPTZ(6);

-- SeedData: Himalayas public jobs API (remote jobs; no key needed). Terms: link to the job on
-- Himalayas, apply through `applicationLink` unchanged, show only in our own app.
INSERT INTO "job_sources" ("key", "name", "kind", "trust_level")
VALUES ('himalayas', 'Himalayas', 'aggregator', 70);
