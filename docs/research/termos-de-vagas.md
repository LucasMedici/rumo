# Pesquisa: termos de vagas de desenvolvimento (2026-11-29)

Base para as **buscas prontas** (etapa 4c) e para o **filtro central** da busca em várias fontes (4b).
Fontes: issues do backend-br/vagas, artigos (Gupy, Alura, levels.fyi, Pragmatic Engineer, Fortune) e as
APIs públicas de Greenhouse, Ashby, Himalayas e Remotive consultadas em 2026-11-29.

## Como os títulos aparecem

### Backend no Brasil

- **Português e inglês misturados, sem padrão.** Exemplos reais do backend-br/vagas:
  - "Desenvolvedor(a) Backend Pleno"
  - "Engenheiro de Software Backend Sênior"
  - "Engenheiro (a) de Software"
  - "Back-end Developer JR"
  - "PL Software Engineer"
  - "Back-end developer Node.js Pleno/Sênior"
  - "Tech Lead Java"
- **Formas neutras de gênero:** "Pessoa Desenvolvedora…", "Pessoa Engenheira de Software Sênior" (Nubank), "Desenvolvedor(a)".
  - Com casamento por palavra inteira, "desenvolvedor" **não** casa com "desenvolvedora".
  - **Decisão para o filtro:** antes de comparar, remover os sufixos `(a)`, `(o)`, `/a` e `(as)`, e casar também os radicais "desenvolvedor/desenvolvedora" e "engenheiro/engenheira".
- **Fintechs e big techs brasileiras quase nunca escrevem "backend".** O padrão é "Software Engineer" + nível:
  - Stone: "SOFTWARE ENGINEER GO PL"
  - EBANX: "Mid-level Software Engineer"
  - QuintoAndar: "Staff Software Engineer II"
  - VTEX: "Senior Software Engineer, Backend"

### Níveis (para o inferidor de senioridade)

| Nível | Variantes |
|---|---|
| Júnior | Júnior, Jr, JR, Early Career, Associate (Databricks, VTEX), New Grad |
| Pleno | Pleno, PL, Pl, Mid-level, Mid, SSR / Semi Senior (vagas em espanhol) |
| Sênior | Sênior, Senior, Sr, Sr. |
| Especialista / Staff | Especialista, Especialista I/II, Master (CI&T: "Master FDE"), Staff, Senior Staff |
| Principal | Principal |
| Liderança | Tech Lead, Lead |

"III" é ambíguo: no Google, SWE III = L4, que é pleno; em outras empresas é sênior. Por isso não inferir nível a partir dele.

### Java e Node/TypeScript

- **Java:** "Desenvolvedor Java Pleno", "Desenvolvedor Backend (Java)", "Backend Developer (Jakarta EE / Quarkus)", "REMOTE JAVA DEVELOPER". Há muito fullstack Java + Angular/React.
  - "java" por palavra inteira não casa com "JavaScript" (correto).
  - Kotlin pode ser backend ou Android.
- **Node/TS:**
  - Grafias: "Node.js", "Node", "NodeJS", "Node JS"
  - Exemplos: "Senior Backend Engineer (Node.js / TypeScript)", "Micro Services Engineer Node Js with Typescript", "(Next.JS - Nest.JS)"
  - Muitas vagas Node no Brasil são fullstack.
- **Armadilha:** excluir "react" derruba vagas back + full. Excluir só "front-end", "frontend" e "front end".

### Forward Deployed Engineer (FDE) e novos cargos de IA

Títulos encontrados nos boards em 2026-11-29:

| Empresa (board) | Títulos |
|---|---|
| OpenAI (Ashby `openai`) | Forward Deployed Engineer, Forward Deployed Software Engineer, Applied AI Engineer (Startups / Digital Natives, São Paulo), Partner Applied AI Engineer - LATAM |
| Anthropic (Greenhouse `anthropic`) | Forward Deployed Engineer, Staff FDE, Applied AI Engineer, Applied AI Architect (pré-venda), Applied AI Research Engineer (pesquisa) |
| Databricks (Greenhouse `databricks`) | AI Forward Deployed Engineer, AI Engineer – FDE, Associate FDE, "Evergreen - FDE Brazil", Deployment Strategist (não é código) |
| Cognition (Ashby `cognition`) | Forward Deployed Engineer - LATAM, Partner Deployed Engineer, Applied AI Engineer |
| Scale AI (Greenhouse `scaleai`) | Frontier Agents Engineer (Forward Deployed), Full-Stack SWE (Forward Deployed), Senior Applied AI Engineer |
| Cohere (Ashby `cohere`) | Forward Deployed Engineer, Agentic Platform; Member of Technical Staff (pesquisa/infra) |
| Decagon (Ashby `decagon`) | Agent Deployment Engineer - Spanish & Portuguese Speaking |
| Glean (Greenhouse `gleanwork`) | Founding Forward Deployed Engineer, AI Engineer |
| Outras | Sierra: Agent Engineer; Lindy: AI Implementation Engineer; Google (via backend-br): FDE Gen AI, São Paulo |

**Vagas FDE e de IA aceitando Brasil/LATAM:** Cognition, Databricks, Decagon, OpenAI (São Paulo), Google Cloud, CI&T, ElevenLabs.

**Armadilhas:**
- "Applied AI" sozinho pega pesquisa e pré-venda; usar "applied ai engineer".
- "Solutions Engineer" costuma ser pré-venda.
- "Deployment Strategist" e "Forward Deployed PM" não são cargos de código.
- "Member of Technical Staff" é quase sempre pesquisa.
- FDE nos EUA pede viagem e, no setor público, cidadania ou clearance.

### Backend remoto internacional

- **Títulos:** Backend Engineer, Senior Back-End Engineer, Staff Software Engineer (Back-End), Platform Engineer, Product Engineer (Node).
- **Níveis:** Senior → Staff → Senior Staff → Principal. Sênior = Google L5 = Meta E5.
- **Busca do Himalayas é aproximada** ("java" devolve vagas React), então o filtro de título do nosso lado é essencial.

### Ruído comum

- **Nível:** estágio, intern, trainee, júnior, early career, new grad.
- **Outras áreas:**
  - QA, SDET, teste
  - mobile, Android, iOS, Flutter
  - front-end
  - dados (data engineer, cientista de dados, analytics engineer)
- **Gestão e não técnicos:** manager, gerente, head, diretor, sales, recruiter.
- **"Treino de IA" e gig:** Micro1, Mercor, Turing, Strider ("Fully Remote | Upto $85/hr"). Tratado pela lista "Empresas a evitar" do Perfil (2026-12-05), não por termos.
- **Vagas afirmativas** ("Women Applicants Only", "exclusiva PcD"): não excluir por padrão.

## Listas de exclusão reutilizáveis

- **Base Brasil:** estagio, estagiario, estagiaria, intern, internship, trainee, aprendiz, junior, jr, early career, front-end, frontend, front end, mobile, android, ios, flutter, react native, qa, quality assurance, teste, testes, tester, sdet, data scientist, cientista de dados, data engineer, engenheiro de dados, analytics engineer, machine learning engineer, manager, gerente, coordenador, head, diretor, director
- **Base internacional:** intern, internship, junior, jr, entry level, new grad, early career, graduate, frontend, front-end, front end, mobile, android, ios, qa, sdet, data scientist, data engineer, machine learning engineer, manager, director, head of, vp, sales, account executive, recruiter, clearance, ts/sci, us citizen, per hour

## Buscas propostas

**Convenção de nome:** `<Área/Stack> · <Senioridade> · <Local>`, com até cerca de 40 caracteres. Senioridade abreviada: "Pleno/Sênior", "Sênior+" ou "Todos".

| # | Nome | Termos no título (algum) | Excluir | Senioridade | Local |
|---|---|---|---|---|---|
| 1 | Backend Node.js/TS · Pleno/Sênior · Brasil | node, node.js, nodejs, node js, typescript, nestjs, nest.js | base BR | pleno, sênior | Brasil |
| 2 | Backend Java · Pleno/Sênior · Brasil | java, spring, spring boot, kotlin, jvm, quarkus, jakarta ee | base BR | pleno, sênior | Brasil |
| 3 | Backend · Pleno/Sênior · Brasil | back-end, backend, back end, engenheiro de software, desenvolvedor backend | base BR + full stack | pleno, sênior | Brasil |
| 4 | Software Engineer · Pleno/Sênior · Empresas BR | software engineer, engenheiro de software, backend, back-end, platform engineer | base BR + security, salesforce, network | pleno, sênior, staff | Brasil (Stone, QuintoAndar, EBANX, VTEX, Nubank) |
| 5 | Backend Node.js/TS · Sênior+ · Remoto intl | iguais à 1 | base intl | sênior, staff | remoto internacional |
| 6 | Backend Java · Sênior+ · Remoto intl | iguais à 2 | base intl | sênior, staff | remoto internacional |
| 7 | FDE · Todos · Brasil | forward deployed, forward-deployed, fde, deployed engineer, deployment engineer, agent engineer, ai implementation engineer | intern, estágio, manager, gerente, product manager, strategist, sales, account | todas | Brasil |
| 8 | FDE · Todos · Remoto intl | iguais à 7 | iguais à 7 + public sector, federal, gov, clearance, ts/sci | todas | remoto internacional |
| 9 | AI Engineer · Pleno/Sênior · Brasil | ai engineer, applied ai engineer, ai software engineer, llm engineer, genai engineer, generative ai engineer, engenheiro de ia, ai developer, agent engineer, ai automation engineer, agentic engineer | research, researcher, scientist, cientista, phd, architect, sales, manager, intern, junior, trainer, annotation, per hour | pleno, sênior, staff | Brasil |
| 10 | AI Engineer · Sênior+ · Remoto intl | iguais à 9 | iguais à 9 + base intl | sênior, staff | remoto internacional |

**Atualização de 2026-12-08** (do vídeo em `video-vagas-gringa.md`): as buscas 9 e 10 ganharam **"ai automation
engineer"** e **"agentic engineer"**. "Agentic AI Engineer" já casava com "ai engineer" (palavras em sequência), e
"QA Automation Engineer" continua de fora. **Design Engineer não virou busca**: é design + front-end, fora do perfil
backend do usuário. As buscas da conta estão todas só em Pleno (decisão de 2026-11-30), diferente das senioridades
da tabela.

**Slugs de board que funcionam:**
- Greenhouse: `anthropic`, `databricks`, `scaleai`, `gleanwork`, `stone`, `quintoandar`, `ebanx`, `vtex`
- Ashby: `openai`, `cognition`, `decagon`, `cohere`, `nubank`
- Lever: nenhuma dessas empresas.

## Links

- https://github.com/backend-br/vagas/issues
- https://www.gupy.io/blog/junior-pleno-senior
- https://www.alura.com.br/empresas/artigos/junior-pleno-senior
- https://www.levels.fyi/blog/big-tech-engineering-levels-compared.html
- https://newsletter.pragmaticengineer.com/p/forward-deployed-engineers
- https://fortune.com/2026/09/03/forward-deployed-engineers-fast-growing-six-figure-silicon-valley-job-integrate-ai-with-customers-tech-careers-palantir/
- https://www.paraform.com/blog/forward-deployed-ai-engineer
