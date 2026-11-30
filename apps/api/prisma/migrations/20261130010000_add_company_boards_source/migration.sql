-- SeedData: company career sites on public ATS job boards (Greenhouse, Lever, Ashby). Official public
-- endpoints meant for embedding a company's own job board; link to the job on the company's board.
INSERT INTO "job_sources" ("key", "name", "kind", "trust_level")
VALUES ('company-boards', 'Sites de carreira das empresas', 'ats', 85);
