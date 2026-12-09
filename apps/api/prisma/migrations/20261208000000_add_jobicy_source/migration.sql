-- SeedData: Jobicy public Jobs API (remote jobs from the last 7 days; no key needed). Terms: credit
-- Jobicy with a link to the listing, apply through the feed's url, one pass per hour at most.
INSERT INTO "job_sources" ("key", "name", "kind", "trust_level")
VALUES ('jobicy', 'Jobicy', 'aggregator', 70);
