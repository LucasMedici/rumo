# Rumo — onde estamos e próximos passos

> Documento de passagem de contexto (atualizado em 2026-12-23). Serve para retomar o projeto sem o
> histórico das conversas: quem for continuar (você ou uma sessão nova do Claude Code) deve ler este
> arquivo, o [`docs/backlog.md`](backlog.md) e as pesquisas em [`docs/research/`](research/).
>
> **Atenção:** o `CLAUDE.md` (regras completas do projeto) está no `.gitignore` e só existe na máquina
> principal. Se ele não estiver disponível, as regras essenciais estão resumidas abaixo.

## Como pedir para o Claude Code continuar

> Leia `docs/roadmap.md`, `docs/backlog.md` e o código antes de começar. Vamos fazer a **etapa X**.
> Apresente o plano primeiro e espere meu OK antes de codar. Siga as regras essenciais do roadmap.

Combinado de trabalho:
- Discutir o plano antes de codar.
- Entregas pequenas, testadas pelo usuário antes do commit.
- Perguntar antes de publicar.

## Estado atual

**Etapas 0 a 5, 4.5 e 7 a 10 concluídas** (a 6, deduplicação, foi para o backlog). O Job Finder está completo e a
primeira entrega de **Currículos** (gerar por vaga) está pronta:

| Etapa | O que entregou |
|---|---|
| 0 | Monorepo pnpm, Biome, CI, Supabase (Postgres) seguro: schema `rumo`, RLS, TLS verificado |
| 1 | Login com e-mail e senha, GitHub e Google (Supabase Auth); a API valida o JWT via JWKS |
| 2 | Vaga canônica (`jobs`, `companies`, `job_listings`), import manual, Minhas vagas |
| Design | Menu de hub à esquerda, tema escuro único "Grafite + floresta" |
| 3 | Framework de fontes (adapters), primeiras fontes, buscas salvas, tela Descobrir |
| 4 | Retenção e armazenamento, **busca única em várias fontes** com botão "Buscar vagas" e painel de progresso, Himalayas, sites de carreira de 14 empresas, 9 buscas prontas |
| 7 | **Acompanhamento:** "Descartar" no Descobrir (some mesmo se as buscas a acharem de novo; filtro "Descartadas" para restaurar); status da candidatura (Salva, Candidatei, Em entrevista, Proposta, Não avançou, Desisti), data da candidatura, anotações e histórico; filtro por status com contagem em Minhas vagas |
| 8 | **Tecnologias e perfil:** dicionário de 97 tecnologias (`contracts/skills.ts`), extraídas do cargo e da descrição de cada vaga (chips no card e no detalhe, filtro "Tecnologia" no Descobrir); tela **Perfil** com as suas tecnologias em 3 níveis (tenho experiência, estou aprendendo, quero aprender) e preferências; "Você tem X das Y tecnologias" no detalhe. Para reprocessar as vagas: `pnpm --filter @rumo/api jobs:reprocess` |
| 4.5 | **Empresas automáticas:** os sites de carreira ficam no banco; o "Buscar vagas" lê os tópicos "Who is hiring" do Hacker News (no máximo 1x por semana) e passa a consultar sozinho as empresas com vagas que batem com as suas buscas (opção "todas as empresas ativas" na fonte). Sem tela de empresas e sem etiquetas IA/FDE, por decisão do usuário |
| 5 | **Busca e filtros no Descobrir:** texto (cargo + empresa, sem acento), busca salva, senioridade, onde (Brasil / remoto internacional), modalidade, fonte, "só novas"; filtros na URL |
| 9 | **Quality Score como selos:** avisos e pontos bons do anúncio nos cards e no detalhe, sem segunda nota |
| 10 | **Match Score:** nota de 0 a 100 de cada vaga para o seu perfil, com os motivos; ordenar por "Mais compatíveis" |
| Currículos | Perfil estilo LinkedIn, chave de IA do próprio usuário (OpenAI) e **currículo gerado por vaga**, com checagem no código e custo de cada um. Falta editar, exportar em PDF e ter modelos |

**Detalhes da etapa 4:**
- **Sem busca automática:** decisão do usuário. As buscas rodam quando ele clica em "Buscar vagas", para controlar quando roda e quanto o banco cresce.
- **Fontes ativas:**
  - Himalayas (remotas abertas ao Brasil);
  - sites de carreira de 14 empresas via Greenhouse, Lever e Ashby (OpenAI, Anthropic, Databricks, Palantir, Cognition, Decagon, Glean, Scale AI, Cohere, Nubank, Stone, QuintoAndar, EBANX, VTEX);
  - Remotive;
  - comunidades brasileiras no GitHub (backend-br/vagas e similares);
  - import manual.
- **Buscas da conta:** 9 buscas prontas, todas **só Pleno (Mid-level)** por decisão do usuário ("tirar as vagas de sênior por enquanto"). As 4 buscas antigas estão pausadas.
- **Banco:** ~12 MB de 500 MB (plano grátis do Supabase); o medidor fica no rodapé do menu.

## Próximas etapas (ordem combinada)

### ✅ Etapa 5 — Busca e filtros no Descobrir (concluída em 2026-12-01)

O que ficou de fora está no backlog: filtro "Com salário", ordenar por salário e full-text na descrição. Abaixo, o plano original, que serve de referência.

**Objetivo:** encontrar rápido o que interessa entre as vagas que as buscas trouxeram. Pedido do usuário: busca por texto + filtros (ex.: "só sênior").

**Plano sugerido** (apresentar e ajustar com o usuário antes de codar):

1. **Contrato** (`packages/contracts/src/jobs.ts`): `discoverQuerySchema`, que estende `listJobsQuerySchema` (`limit`, `cursor`) com:
   - `q`: texto, procurado no cargo e na empresa;
   - `seniority[]`, `workMode[]`;
   - `location`: `brazil` | `remote_international`;
   - `source[]`: himalayas, company-boards, remotive, github-issues;
   - `searchId`: só as vagas de uma busca;
   - `hasSalary`: boolean;
   - `newOnly`: só as da última busca;
   - `sort`: `recent` (padrão) ou `salary`.
2. **API** (`apps/api/src/modules/jobs/`):
   - `GET /discover` aceita esses filtros; o `jobsService.discoverForUser` monta o `where` do Prisma.
   - **Cuidado:** hoje o `where` já filtra só buscas ativas e vagas não vencidas (`expires_at`). Os filtros novos se somam a isso.
   - **Texto:**
     - **v1:** `contains` + `mode: 'insensitive'` no título e no nome da empresa (o volume é de centenas a poucos milhares de vagas).
     - **Acentos** ("sênior" vs "senior"): avaliar uma coluna normalizada (minúsculas, sem acento), preenchida no `upsertFromSource`/`importManual`.
     - **Depois** (o roadmap prevê): `tsvector` + `unaccent`/`pg_trgm` em migration com SQL próprio.
   - **"Brasil" e "remoto internacional":** reaproveitar as regras de `searches/domain/criteria.ts` (`isRemoteAcceptingBrazil`) ou aproximar com `country_code`/`work_mode` no SQL. Registrar a decisão.
   - Testes: `jobs.service.test.ts` (o `where` gerado) e `jobs.routes.test.ts` (validação dos parâmetros).
3. **Web** (`apps/web/src/features/discover/`):
   - **Barra de filtros no topo da lista:** campo de busca + chips (Senioridade, Onde, Modalidade, Fonte, Busca, "Com salário", "Só novas"), seguindo a diretriz de design "filtros como barra/chips no topo da lista".
   - **Filtros na URL** (`?q=&seniority=mid&...`): recarregar e compartilhar o link mantém o filtro. O `?job=` (vaga selecionada) já está na URL; preservar os dois.
   - Hooks que leem a URL precisam de `<Suspense>` (exigência do `cacheComponents` do Next 16; o `next build` falha sem isso).
   - O hook `useDiscover` (`features/jobs/api.ts`) passa os filtros na query key.
   - **Contador e estado vazio:** "23 vagas", e "Nenhuma vaga com esses filtros", com um botão "Limpar filtros".
4. **Pronto quando:**
   - filtrar por texto, senioridade, fonte e "só novas" funciona;
   - o filtro sobrevive a recarregar a página;
   - o layout continua cabendo na tela (as colunas rolam por dentro);
   - lint, typecheck, testes e `next build` passam.

### ✅ Etapa 7 — Acompanhamento (concluída em 2026-12-01)

Como ficou:
- **Descartar:** tabela `dismissed_jobs`; não protege da retenção.
- **Status, anotações e data da candidatura:** colunas em `user_jobs`.
- **Histórico:** tabela `application_events`.
- **Remover da lista** apaga o acompanhamento.
- **Botão "Candidatei" saiu do detalhe**, por ser redundante com "Salvar". No lugar, desde 2026-12-05, ao voltar para a aba depois de clicar em "Candidatar-se", o detalhe pergunta "Você se candidatou?" e, com um clique, marca "Candidatei" com a data (`applied-prompt.tsx`; não pergunta se a vaga já passou de "Salva").

Abaixo, o plano original, que serve de referência.

**Objetivo:** triagem e acompanhamento das candidaturas.

**Plano sugerido:**
1. **Banco:** `user_jobs` ganha:
   - `status`: enum `saved` | `applied` | `interviewing` | `offer` | `rejected` | `withdrawn`;
   - `hidden` (boolean), `notes` (texto), `applied_at`.
   Opcionalmente, uma tabela `application_events` (linha do tempo: mudou de status, anotação, data), com `user_id`, RLS e índice.
2. **API:**
   - `PATCH /jobs/:id/tracking` (status, oculta, notas);
   - `POST /jobs/:id/hide` como atalho;
   - o Descobrir passa a esconder as vagas ocultas;
   - incluir o método novo no CORS se for diferente de GET/POST/PATCH/DELETE.
3. **Web:**
   - **Ações rápidas no card do Descobrir:** "Ocultar" e "Candidatei", seguindo o padrão de botão por cima do link esticado, com `z-10`;
   - **Minhas vagas:** abas ou filtros por status, e a linha do tempo no detalhe da vaga.
4. **Retenção:**
   - qualquer vaga com registro em `user_jobs` já conta como interação e nunca é apagada;
   - decidir se "oculta" conta como interação (sugestão: **não**, a oculta pode ser apagada pela limpeza).

### ✅ Ajustes rápidos (2026-12-05)

- **"Você se candidatou?"** depois do "Candidatar-se" (ver etapa 7).
- **Empresas a evitar** no Perfil (`user_profiles.blocked_companies`, comparadas por `normalizeCompanyName`): as vagas delas somem do Descobrir e não são gravadas nas próximas buscas (contam como `filtered`). Sugestão usada: Mercor, micro1, Invisible Technologies, Rise Data Labs, Turing, Outlier, DataAnnotation.
- **Retenção:** vagas de sites de carreira (`kind 'ats'`) não saem mais pela idade (60 dias desde que foram encontradas nem publicação antiga); só saem quando somem da fonte por 30 dias ou vencem.

### ✅ Etapa 10 — Match Score (concluída em 2026-12-06)

Nota de 0 a 100 de cada vaga para o perfil do usuário, com os motivos:
- **Regras puras** em `apps/api/src/modules/scoring/match/match-score.ts` (com testes). Critérios e pesos da versão 1 (`MATCH_SCORE_VERSION`): tecnologias 50, senioridade 25, cargo de interesse 10, local 10, modalidade 5.
  - **Tecnologias:** as 10 principais da vaga, as primeiras pesando mais; tenho experiência = 100%, aprendendo = 60%, quero aprender = 30%.
  - **Senioridade:** mesmo nível = tudo, um nível de diferença = metade.
  - **Dado que a vaga não informa** (incluindo vaga sem tecnologia reconhecida) conta metade.
  - **Campo vazio no perfil:** o critério sai da conta e os outros dividem os pontos (sempre somam 100).
  - **Faixas:** alta ≥ 85 (limão), média 65–84, baixa < 65. A barra é alta de propósito, porque as buscas já filtram senioridade, local e modalidade.
- **Calculada na leitura, sem tabela** (decisão de 2026-12-06): depende só da vaga e do perfil, custa menos de 1 ms para centenas de vagas e nunca fica desatualizada. Os pesos são uma constante versionada no código. `scoring_configs` e `job_match_scores` ficam para quando os pesos forem editáveis ou o volume pedir ordenação no banco (backlog).
- **API:** `match` (nota, faixa, versão e critérios) em todo `JobSummary`/`JobDetail`; `GET /discover?sort=match` ordena pelos mais compatíveis.
- **Web:**
  - selo "87%" nos cards (Descobrir e Minhas vagas);
  - seção "Compatibilidade" no detalhe, com uma linha por critério (explicação + pontos);
  - "Mais recentes / Mais compatíveis" no Descobrir (`?ordem=compatibilidade`).
- **Calibração com os dados reais:** quase todas as vagas ficam altas (mediana ~88); o usuário achou ok manter. Mais sinais (inglês, anos de experiência, salário) estão no backlog.

**Desempenho (revisado junto, 2026-12-06):** o banco responde em ~1 ms, mas do PC do usuário cada ida e volta ao Supabase (`us-east-1`) custa ~150 ms.
- Conexões mantidas por 5 min (`idleTimeoutMillis`; abrir uma custa ~1 s).
- `relationJoins` do Prisma ligado (relações numa consulta só): detalhe da vaga ~1 s → ~0,15 s.
- Descobrir busca o perfil e as vagas em paralelo (empresas a evitar filtradas em código): 1,2–3,4 s → ~0,5–0,75 s.
- **Bug corrigido:** as colunas que rolam no Descobrir precisam de `relative`; sem isso, textos `sr-only` escapavam e esticavam a página.

### ✅ Etapa 9 — Quality Score como selos (concluída em 2026-12-08)

**Decisão do usuário:** a qualidade **não** vira uma segunda nota no card (seriam dois números, confuso). Ela aparece como **selos**: o card continua com um número só, o da compatibilidade. Continua independente do Match Score, que diz se a vaga combina com você; a qualidade diz se o anúncio vale o seu tempo e é igual para todo mundo.

- **Regras puras** em `apps/api/src/modules/scoring/quality/job-quality.ts` (`QUALITY_SCORE_VERSION` 1), com testes. Sinais:
  - ✓ salário publicado;
  - ✓ direto do site da empresa (fonte `kind 'ats'`);
  - ✓ publicada há até 7 dias;
  - ✓ contrata de fora (a descrição cita Brasil, LATAM, worldwide, Deel, Remote.com, Oyster ou contractor);
  - ⚠ publicada há mais de 30 dias;
  - ⚠ sem data de publicação;
  - ⚠ só para os EUA;
  - "não publica salário" como informação.
  - `points` (bons − avisos) só desempata o "Mais compatíveis".
- **Detecção no texto** em `jobs/domain/hiring-region.ts` (`hiresAbroad`, `usOnlyRequirement`, `isUsOnlyJob`), com frases reais testadas. "Government contractor" não conta como contratar de fora. "No visa sponsorship" ficou de fora por ser ambíguo.
- **A busca não grava** vagas fora do Brasil que exigem os EUA e não citam contratação de fora (contam como `filtered`).
- **Calculada na leitura**, como o Match Score, sem migration. Nas listas, a descrição não é carregada para todas as candidatas, então o desempate usa só os sinais sem texto.
- **Web:**
  - até 3 selos no card (avisos primeiro, em `warning`; o salário não vira selo porque o card já mostra o valor);
  - seção "Sobre a vaga" no detalhe, abaixo de Compatibilidade.
- **Dados reais (85 vagas):** 43 sem selo, 27 com um, 15 com dois ou mais. Mais comuns: "Aceita Brasil" (22), "Direto da empresa" (14), mais de 30 dias (12).

### Decisões de 2026-12-08 (depois da etapa 9)

- **Termos novos:** as buscas de AI Engineer ganharam "ai automation engineer" e "agentic engineer".
- **Etapa 6 (deduplicação) foi para o backlog:** nenhuma vaga do banco aparecia em mais de uma fonte. Volta quando aparecerem vagas repetidas no Descobrir.
- **Y Combinator testado e descartado:** 216 empresas confirmadas nos ATS (4.311 vagas), mas só 3 vagas servem para quem busca do Brasil. Detalhes em `docs/research/fontes-de-vagas.md`, seção F.

### ✅ Jobicy (2026-12-08)

Nova fonte: vagas remotas da última semana abertas à América Latina (`geo=latam`, já inclui Brasil e "Anywhere"). Termos: crédito com link, candidatura pela página da Jobicy, no máximo uma passada por hora. No teste, 3 das 236 vagas da semana serviam às buscas (pouco, mas barato e certeiro). Migration `add_jobicy_source` (só o seed); a fonte foi adicionada às 8 buscas ativas do usuário (menos a "Empresas BR").

### 2026-12-09 — lista do facul.dev

- Testados Get on Board, RemoteOK, Working Nomads, Programathor e Remotar: nenhum integrado (pouco volume para quem está no Brasil, feed parado ou termos que proíbem). Sites para consultar à mão: `docs/research/sites-de-vagas-manuais.md`.
- **XP Inc.** e **Wildlife Studios** entraram no catálogo de empresas (migration `catalog_xp_wildlife`).
- **Correção:** títulos com vários níveis ("Pleno, Sênior e Especialista", "Jr/Pl") agora ficam sem senioridade e passam nas buscas; antes eram lidos como o nível mais alto.

### Próxima — a decidir

O Job Finder está completo e o currículo por vaga está pronto. Pedidos em aberto: editar, exportar em PDF e modelos de currículo (abaixo), o Simulador de Entrevistas e o **deploy**. Outras fontes (RemoteOK, Working Nomads) só se faltar vaga no uso diário.

### Depois (ordem a confirmar)

- **6 — Deduplicação entre fontes:** a mesma vaga em fontes diferentes (ex.: Himalayas e o site da empresa) vira uma vaga com vários `job_listings`. A regra é conservadora: na dúvida, não fundir, e toda fusão fica rastreável. As funções puras ficam em `jobs/domain/`, com testes.
- **Fora do Job Finder** (não implementar sem pedido explícito): o que falta do Resume Generator e o Interview Simulator.

**Pendências menores:** ver `docs/backlog.md`. Entre elas:
- a chave opcional da Himalayas;
- o checklist de produção (domínio, SMTP, deploy).

## 📄 Currículos (Resume Generator, na `main` desde 2026-12-23)

Pedido do usuário em 2026-12-08, em paralelo ao Job Finder. Regra central: o currículo **não deve inventar**, só selecionar e reescrever o que está no Perfil. O código confere parte disso (abaixo); a tela diz o que ele não confere. Decisões:

- **Idioma:** o currículo sai no idioma da vaga (vaga em inglês → currículo em inglês), a partir de uma base única.
- **IA com a chave do próprio usuário:** Configurações → Conexões → Chaves de API. O Rumo identifica a plataforma pela chave, lista os modelos que ela alcança e recomenda um. A chave fica criptografada no banco e nunca volta ao navegador. Para testar há só chave da **OpenAI**: ela é a primeira integração.
- **Ordem:** ✅ Perfil estilo LinkedIn → Configurações/IA → importar o perfil do LinkedIn (PDF) → gerar currículo por vaga (com checagem de invenções no código) → PDF.

### ⏭️ Depois: editar, exportar PDF e modelos de currículo

Pedido do usuário em 2026-12-23, para mais à frente (não é a próxima entrega). As decisões ainda estão abertas.

- **Editar** o texto gerado antes de exportar. Decidido em 2026-12-22 que vem junto com o PDF.
- **Exportar PDF.** Opções: imprimir pelo navegador com CSS de impressão (sem dependência) ou gerar na API (react-pdf/Puppeteer, mais controle e mais peso). O Storage do Supabase entra só se o PDF precisar ficar guardado.
- **Modelos (templates):** mais de um visual, por exemplo clássico de uma coluna (amigável a ATS) e moderno, escolhido na hora de exportar. O conteúdo continua o mesmo JSON: trocar de modelo não gera de novo nem custa tokens.

### ✅ Gerar currículo por vaga (2026-12-22)

- Botão no detalhe da vaga e página **Currículos** (`/resumes`). Tabela `resumes` (migration `20261222000000_resumes`), com o conteúdo em JSON, o idioma da vaga, os tokens e o custo.
- **Checagem contra invenções no código:** empresas, datas, certificados, contatos, formação (nível e área) e idiomas (nome e nível) vêm do Perfil. Formação e idiomas são traduzidos por tabela (`resumes/domain/translations.ts`), não pela IA; o que a tabela não conhece sai como está no Perfil, com aviso. Número, tecnologia ou senioridade que não estão no Perfil fazem o texto voltar ao original, e a tela mostra a correção. Tecnologia citada no "Sobre" só como estudo não conta como experiência.
- **O que a checagem não cobre:** ver `docs/backlog.md`, "Currículos: o que a checagem ainda não confere"
- O custo de cada currículo vem dos tokens vezes o preço que o usuário informa por modelo em Configurações.
- Ajustes do primeiro teste (2026-12-23): no máximo 15 competências (as que a vaga pede primeiro, depois as do emprego mais recente) e bullets da mesma experiência sem repetir o mesmo assunto.

### ✅ Configurações → chaves de API (2026-12-15, na `main` em 2026-12-22)

- Módulo `ai` na API: `user_ai_connections` (uma chave por plataforma, criptografada com AES-256-GCM, chave-mestra em `AI_KEYS_ENCRYPTION_KEY`, ligada a "usuário:plataforma"), rotas `/ai/connections` (testar e salvar a chave listando os modelos, escolher modelo, remover; teste de chave limitado a 10/min). A chave nunca volta ao navegador, só o começo e o fim (`sk-proj-…a1b2`).
- **Sem selos de "recomendado/mais barato"** (decisão do usuário em 2026-12-15): a OpenAI não informa preços pela API e os nomes não dizem o preço (de "gpt-5-nano" passou a faixas como "gpt-6-luna"); a regra pelo nome errou duas vezes. A lista vem dos mais novos para os mais antigos, o usuário escolhe o modelo (nenhum é pré-escolhido) e a tela leva à página de preços da OpenAI.
- **Na geração de currículos:** mostrar o custo real de cada currículo a partir dos tokens que a plataforma informa. Para os testes o usuário usa o modelo mais barato (gpt-6-luna, ~US$ 0,10/0,50 por milhão em fontes de terceiros de 2026).

### ✅ Perfil estilo LinkedIn (2026-12-09)

- O Perfil virou a base de carreira: cabeçalho (nome, título, onde mora, contatos), sobre, experiências (período, conquistas uma por linha, tecnologias usadas), competências por categoria, formação, certificados, projetos, idiomas com nível e "O que você procura".
- Cada seção salva sozinha (`PATCH /profile`, só os campos enviados mudam). As listas ficam em colunas JSON em `user_profiles` (migration `20261208010000_profile_career`), validadas pelos contratos; item que deixa de passar é ignorado na leitura, sem quebrar o perfil.
- Telefone com `+55` fixo e máscara, salvo como `+55 11 93472-3219`. Local por autocomplete (municípios do IBGE + países em pt-BR, `apps/web/public/data/locations.json`, gerado por `apps/web/scripts/gen-locations.mjs`).

## Regras essenciais (resumo do CLAUDE.md)

**Stack:**
- pnpm workspaces: `apps/web`, `apps/api`, `packages/contracts`, `packages/config`.
- Node 24, pnpm 12.
- **API:** Fastify + TypeScript + Zod (`fastify-type-provider-zod`). **Não usar NestJS.**
- **Web:** Next.js 16 (App Router, Turbopack, `cacheComponents`), React 19, Tailwind 4, shadcn/ui (Base UI), TanStack Query. Ler `apps/web/node_modules/next/dist/docs/` antes de usar APIs do Next.
- **Contratos:** schemas Zod em `packages/contracts`, compartilhados por web e API, com imports relativos usando `.ts` e nada de `enum`/`namespace`.
- **Banco:** Supabase Postgres via Prisma, com migrations versionadas em `apps/api/prisma/migrations/`.

**Banco e segurança:**
- **Todas as tabelas ficam no schema `rumo`.** Toda tabela nova precisa de `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` na própria migration.
- O isolamento entre usuários é feito **no backend**, sempre filtrando por `user_id`.
- `$queryRaw` não usa o schema automaticamente: escrever `rumo.tabela`.
- Cada ida e volta ao banco custa ~150 ms a partir do PC do usuário: preferir menos consultas (o `relationJoins` do Prisma está ligado; consultas independentes em `Promise.all`).
- **Banco único (dev = uso real):** nunca rodar `migrate reset`, `db push --force-reset`, `DROP` ou apagar dados sem confirmação explícita do usuário. Migrations são mostradas ao usuário antes de aplicar (`pnpm --filter @rumo/api db:migrate`).
- Rotas protegidas usam `requireAuth` como hook **`preValidation`**.
- Erros sempre no formato `{ error: { code, message, details? } }` (subclasses de `AppError`).
- O CORS lista os métodos explicitamente.

**Arquitetura (monólito modular):**
- Cada módulo exporta rotas e services; as dependências são montadas à mão em `apps/api/src/container.ts`, sem framework de DI.
- Cada módulo é dono das suas tabelas; outros módulos usam o service dele.
- Regras de negócio são funções puras em `domain/`, com testes.

**Fontes de vagas:**
- Somente APIs oficiais, feeds e integrações autorizadas. **Proibido scraping de LinkedIn, Gupy, Indeed, Glassdoor, Wellfound e YC Work at a Startup.**
- Conferir termos de uso **e** preço antes de integrar uma fonte.
- Nova fonte = pasta em `job-sources/adapters/<fonte>/` (adapter + fixture real + testes) + registro em `container.ts` + `sourceKeys`/`searchSourceSchema` em `contracts/sources.ts` + rótulos em `web/features/searches/format.ts` + linha em `job_sources` numa migration.
- Ao mudar a normalização, subir o `normalizationVersion` do adapter.

**Busca:** filtro central em `apps/api/src/modules/searches/domain/criteria.ts`, igual para todas as fontes:
- vaga que não casa com nenhuma busca não é gravada;
- editar critérios ou fontes de uma busca refaz o filtro nas vagas que ela já tinha;
- o Descobrir mostra só as buscas ativas;
- "Nova" = encontrada na última busca.

**Retenção** (`jobs/domain/retention.ts`):
- vagas fora de Minhas vagas são apagadas após 30 dias sem aparecer, 60 dias desde que foram encontradas ou publicação há mais de 30 dias (essas duas não valem para sites de empresa), ou validade vencida;
- vagas salvas nunca são apagadas.

**Código:**
- TypeScript `strict`. Código, identificadores e commits em **inglês**; textos de interface em **português**.
- Biome: 2 espaços, aspas simples, sem ponto e vírgula, linha de 100.
- Evitar abstração sem uso real.
- Na web, usar sempre os tokens de cor (`bg-background`, `text-muted-foreground`…), nunca cores fixas.

**Documentação:**
- README em inglês, com cópia pt-BR em `docs/README.pt-BR.md`; ao alterar um, atualizar o outro.
- Pendências "para depois" vão para `docs/backlog.md`.

**Commits:** **nunca** adicionar `Co-Authored-By: Claude` nem "Generated with Claude Code".

## Comandos

```bash
nvm use                                    # Node 24
pnpm install
cp apps/api/.env.example apps/api/.env     # DATABASE_URL (Session pooler) e SUPABASE_URL
cp apps/web/.env.example apps/web/.env.local
pnpm dev                                   # web :3000 + API :3333
pnpm lint && pnpm typecheck && pnpm test   # verificações (o CI roda isso + o build)
pnpm --filter @rumo/web build              # pega erros do Next (Suspense/cacheComponents)
pnpm --filter @rumo/api db:migrate         # aplica migrations (revisar antes!)
```

Se uma mudança no `globals.css` não aparecer no `next dev`: parar o dev, apagar `apps/web/.next` e subir de novo.
