<h1 align="center">Rumo</h1>

<p align="center">
  <b>Tech jobs from several sources, compared with your profile, in one place.</b><br>
  Search, save the ones worth it, track your applications<br>
  and generate a resume for each job.
</p>

<p align="center">
  <a href="https://github.com/LucasMedici/rumo/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/LucasMedici/rumo/ci.yml?branch=main&style=flat-square&label=CI"></a>
  <a href="https://nodejs.org/"><img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-141718?style=flat-square&logo=nodedotjs&logoColor=white"></a>
  <a href="https://www.typescriptlang.org/"><img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-141718?style=flat-square&logo=typescript&logoColor=white"></a>
  <a href="https://nextjs.org/"><img alt="Next.js" src="https://img.shields.io/badge/Next.js-141718?style=flat-square&logo=nextdotjs&logoColor=white"></a>
  <a href="https://fastify.dev/"><img alt="Fastify" src="https://img.shields.io/badge/Fastify-141718?style=flat-square&logo=fastify&logoColor=white"></a>
  <a href="https://supabase.com/"><img alt="Supabase" src="https://img.shields.io/badge/Supabase-141718?style=flat-square&logo=supabase&logoColor=white"></a>
</p>

<p align="center">
  <a href="#what-it-does">What it does</a> ·
  <a href="#where-the-jobs-come-from">Sources</a> ·
  <a href="#run-it">Run it</a> ·
  <a href="#code">Code</a> ·
  <a href="docs/roadmap.md">Roadmap</a>
</p>

<p align="center">
  <b>English</b> · <a href="docs/README.pt-BR.md">Português (Brasil)</a>
</p>

<!-- Image: Discover, list and job side by side (docs/images/discover.webp) -->

## What it does

### Search once

Save the searches you care about: role, seniority, location and work mode. Click **Buscar vagas** and Rumo goes
through every source you picked, showing the progress of each one. It only keeps jobs that match one of your searches.

<!-- Image: search progress by source (docs/images/search.webp) -->

### See why a job fits

Each job gets a score from 0 to 100 against your profile. Technologies weigh the most, then seniority, role, location
and work mode. Open the job to see where the points came from and which technologies you are missing.

The posting itself gets badges: it's recent, it shows the salary, it comes straight from the company's site, it's more
than 30 days old, it only hires in the US.

<!-- Image: score with its reasons (docs/images/match.webp) -->

### Keep track of applications

Rumo opens the job on its original site and you apply there. When you come back, it asks if you applied. From then on
you have the status, your notes and the history in one place. Found a job somewhere else? Add it by hand.

<!-- Image: My jobs with status, notes and history (docs/images/jobs.webp) -->

### Generate a resume for the job

Rumo picks what matters from your profile and writes the resume in the language of the posting. It uses your own API key
from OpenAI, the only AI platform it supports for now,
and the model you choose, so **OpenAI charges you for each resume**. Fill in the model's prices and Rumo shows the
cost.

Companies, dates, education, languages and certifications are copied from your profile. The AI doesn't write them.
Rumo also checks the numbers, technologies and seniority in the text the AI wrote. The check can miss things, so read
the resume before you send it.

You can't edit the resume or download a PDF yet. That's next on the [roadmap](docs/roadmap.md).

<!-- Image: a generated resume (docs/images/resume.webp) -->

## "Does it apply for me?"

No. You apply, on the company's site. It also doesn't search on its own: nothing runs until you click the button.

## Where the jobs come from

| Source | What it brings |
| --- | --- |
| Company career sites | Jobs posted on Greenhouse, Lever and Ashby. Rumo finds the companies in Hacker News' "Who is hiring" threads |
| [Himalayas](https://himalayas.app) | Remote jobs open to people in Brazil |
| [Remotive](https://remotive.com) | International remote jobs |
| [Jobicy](https://jobicy.com) | Remote jobs from the last week, open to Latin America |
| GitHub | Brazilian community boards, such as [backend-br/vagas](https://github.com/backend-br/vagas) and [frontendbr/vagas](https://github.com/frontendbr/vagas) |

Rumo only uses official APIs and public feeds. LinkedIn, Indeed, Glassdoor and Gupy are out because they don't allow
scraping. If the same job is on two sources, it shows up twice.

## Run it

You need [Node.js 24](https://nodejs.org/), [pnpm](https://pnpm.io/) and a [Supabase](https://supabase.com/) project.

1. Get the code and create the two settings files:

   ```bash
   git clone https://github.com/LucasMedici/rumo.git
   cd rumo
   pnpm install
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env.local
   ```

2. Fill them in with the data from your Supabase project:

   | File | Variable | What goes there |
   | --- | --- | --- |
   | `apps/api/.env` | `DATABASE_URL` | Connect › Session pooler, with your database password |
   | `apps/api/.env` | `SUPABASE_URL` | The project URL |
   | `apps/api/.env` | `AI_KEYS_ENCRYPTION_KEY` | Only for resumes. Uncomment it and use the output of `openssl rand -base64 32` |
   | `apps/web/.env.local` | `NEXT_PUBLIC_SUPABASE_URL` | The same project URL |
   | `apps/web/.env.local` | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings › API Keys, the one that starts with `sb_publishable_` |

3. In Supabase, turn on **Enforce SSL** (Database › Settings) and leave only the `public` schema exposed in the
   **Data API** (Project Settings › Data API). Never expose the `rumo` schema.

4. Create the tables and start the app:

   ```bash
   pnpm --filter @rumo/api db:migrate
   pnpm dev
   ```

Open <http://localhost:3000> and create an account with email and password. The Google and GitHub buttons only work
after you set up those providers in Supabase.

### First steps

The interface is in Portuguese, so these are the names you will see on the screen.

1. Fill in **Perfil**. The score and the resumes come from it.
2. Create a search in **Filtros de busca**.
3. Click **Buscar vagas** and go through the results in **Descobrir**.
4. To generate resumes, add your OpenAI key and choose a model in **Configurações**.

## Code

A pnpm monorepo, all in TypeScript.

| Folder | What lives there |
| --- | --- |
| [`apps/web`](apps/web) | The interface: Next.js, React, Tailwind and TanStack Query |
| [`apps/api`](apps/api) | The API: Fastify, Zod and Prisma. Each job source has its own adapter |
| [`packages/contracts`](packages/contracts) | The Zod schemas that the web and the API share |

Supabase provides Postgres and login. Before you send a change, run `pnpm lint`, `pnpm typecheck` and `pnpm test`.
