# Sites de vagas para consultar manualmente

Lugares com vagas que o Rumo **não** busca sozinho: os termos proíbem automação, não há API pública ou o
volume para quem mora no Brasil não compensou integrar. Servem para olhar à mão, no navegador.

Atualizado em 2026-12-09. Fontes: a pesquisa em `fontes-de-vagas.md` e a lista do
[facul.dev](https://www.facul.dev/pt/jobs), uma lista curada de 211 sites de vagas.
O que o Rumo já busca sozinho: Himalayas, Remotive, Jobicy, GitHub (comunidade BR) e os sites de carreira das
empresas (Greenhouse, Lever e Ashby).

## Proibido automatizar (só manualmente)

| Site | Por quê |
|---|---|
| [LinkedIn Jobs](https://www.linkedin.com/jobs/) | Os termos proíbem robôs; há precedente judicial. Entra no Rumo só pelos alertas por e-mail do usuário (backlog) |
| [Gupy](https://portal.gupy.io/) | Os termos proíbem agregar ou copiar vagas. Muitas empresas brasileiras usam a Gupy (Creditas, por exemplo) |
| [Indeed Brasil](https://br.indeed.com/) | Os termos proíbem coleta |
| [Glassdoor Brasil](https://www.glassdoor.com.br/) | Os termos proíbem coleta |
| [Wellfound](https://wellfound.com/) (ex-AngelList) | Os termos proíbem coleta |
| [Y Combinator: Work at a Startup](https://www.workatastartup.com/) e [ycombinator.com/jobs](https://www.ycombinator.com/jobs) | Os termos do YC proíbem robôs. A lista de empresas foi testada pelos sites de carreira (abaixo) e descartada |
| [Remotar](https://remotar.com.br/) | Vagas remotas brasileiras (~260 ativas). A API que o site usa não é pública e os termos proíbem "scripts" e "Robot/Crawler" |

## Sem API pública

| Site | Foco | Observação |
|---|---|---|
| [Vagas.com](https://www.vagas.com.br/) | Brasil, geral | — |
| [Catho](https://www.catho.com.br/) | Brasil, geral | — |
| [InfoJobs](https://www.infojobs.com.br/) | Brasil, geral | — |
| [GeekHunter](https://www.geekhunter.com/) | Brasil, tecnologia | — |
| [Coodesh](https://coodesh.com/) | Brasil, tecnologia | — |
| [Trampos.co](https://trampos.co/) | Brasil, tecnologia e criativos | — |
| [Programathor](https://programathor.com.br/) | Brasil, tecnologia | Tem feed RSS, mas parou de atualizar em agosto de 2026 |
| [Torre](https://torre.ai/) | América Latina | — |
| [We Work Remotely](https://weworkremotely.com/) | Remoto global | Tem RSS, mas os termos não estão claros: não guardar as vagas até esclarecer |
| [JustRemote](https://justremote.co/) | Remoto global | — |
| [Welcome to the Jungle](https://www.welcometothejungle.com/) | Global/Europa | — |
| [Arc.dev](https://arc.dev/) | Remoto global, devs | — |
| [HN Hiring](https://hnhiring.com/) | Tópicos "Who is hiring" do HN | O Rumo já lê esses tópicos para descobrir empresas |
| [DevJobsScanner](https://www.devjobsscanner.com/) | Agregador global | — |
| [Startup.jobs](https://startup.jobs/) | Startups, global | — |

Nestes sites, "—" quer dizer que não achamos API pública; os termos não foram lidos em detalhe.

## Têm API, mas renderam pouco (testadas e não integradas)

| Site | Teste | Quando reconsiderar |
|---|---|---|
| [Get on Board](https://www.getonbrd.com/) | API grátis e oficial. Quase tudo é do Chile: das 324 vagas de programação e IA, 1 do último mês serviria (2026-12-09). Os termos proíbem cobrar de quem procura vaga e treinar IA com os dados | Se as buscas mudarem para LATAM em geral |
| [RemoteOK](https://remoteok.com/) | API com link de volta obrigatório. Das 100 mais recentes, 56 eram só para os EUA e ~2 abertas à América Latina (2026-12-09) | Se faltar vaga remota internacional |
| [Working Nomads](https://www.workingnomads.com/) | API com só 23 vagas no mês inteiro (2026-12-09) | Dificilmente |
| Empresas do Y Combinator | 216 empresas confirmadas nos sites de carreira (4.311 vagas), mas só 3 abertas a quem está no Brasil (2026-12-08). Detalhes em `fontes-de-vagas.md`, seção F | Para vagas com relocação |
| [Adzuna](https://www.adzuna.com.br/) | A API exige plano pago | Não |
| [Jooble](https://br.jooble.org/) | Cota e preço reais não confirmados | Só se for grátis de fato |

## Redes de talentos e consultorias que contratam no Brasil

Candidatura pelo site de cada uma. Elas recrutam brasileiros para clientes de fora, geralmente como contractor.

- **Brasil e América Latina:** [Revelo](https://www.revelo.com/), [Strider](https://www.onstrider.com/),
  [BairesDev](https://talent.bairesdev.com/), [Jobsity](https://careers.jobsity.com/) (usa Teamtailor),
  [Howdy](https://www.howdylatam.com/), [Near](https://www.hirewithnear.com/).
- **Globais:** [Toptal](https://www.toptal.com/), [Turing](https://work.turing.com/), [Andela](https://andela.com/),
  [Crossover](https://www.crossover.com/), [X-Team](https://jobs.x-team.com/), [Lemon.io](https://lemon.io/),
  [Proxify](https://career.proxify.io/), [Index.dev](https://workspace.index.dev/), [Gun.io](https://gun.io/),
  [Scalable Path](https://www.scalablepath.com/).
- **Consultorias com escritório no Brasil:** [CI&T](https://ciandt.com/), [Globant](https://career.globant.com/),
  [Thoughtworks](https://www.thoughtworks.com/), [Wizeline](https://www.wizeline.ai/), [Zup](https://www.zup.com.br/).
- Toptal (Lever), Turing e Wizeline (Greenhouse) têm site de carreira que o Rumo lê, mas em 2026-12-09 nenhuma
  vaga delas passava nas buscas. Dá para adicioná-las depois, se isso mudar.

## Empresas para acompanhar

- **No Rumo** (sites de carreira lidos em toda busca): Nubank, Stone, QuintoAndar, EBANX, VTEX, XP Inc. e Wildlife
  Studios, além das de IA (OpenAI, Anthropic, Databricks, Cognition…).
- **Brasileiras fora do Rumo** (outros sistemas de vagas, muitas na Gupy):
  [Mercado Livre](https://careers-meli.mercadolibre.com/), [iFood](https://carreiras.ifood.com.br/), PicPay,
  [Hotmart](https://hotmart.com/), [CloudWalk](https://lp.cloudwalk.io/), Creditas (Gupy).
- **Remote-first:** GitLab, Canonical, Vercel e Wikimedia estão no Greenhouse, mas sem vagas para as buscas em
  2026-12-09. Também na lista: Automattic, Zapier, Toggl, Doist (Todoist), Supabase e Sourcegraph.
- **Big techs:** Google, Microsoft, Amazon, Meta, Uber, Spotify, Oracle, SAP, Salesforce, IBM (sites próprios).

## Dicas para buscar à mão

- **Buscas no Google pelos sites de carreira** (trocar as palavras pela stack):
  - `site:jobs.lever.co remote "latam" engineer`
  - `site:boards.greenhouse.io OR site:job-boards.greenhouse.io "brazil" engineer`
  - `site:jobs.ashbyhq.com remote "americas" engineer`
  - `site:apply.workable.com remote "latin america" developer`
- **Repositórios de vagas no GitHub** que o Rumo não lê (aba Issues):
  [react-brasil/vagas](https://github.com/react-brasil/vagas), [androiddevbr/vagas](https://github.com/androiddevbr/vagas),
  [qa-brasil/vagas](https://github.com/qa-brasil/vagas). O Rumo já lê backend-br, frontendbr, CocoaHeadsBrasil e
  dotnetdevbr.
- **Listas de empresas remotas:** [remoteintech/remote-jobs](https://github.com/remoteintech/remote-jobs),
  [awesome-remote-job](https://github.com/lukasz-madon/awesome-remote-job),
  [established-remote](https://github.com/yanirs/established-remote),
  [hiring-without-whiteboards](https://github.com/poteto/hiring-without-whiteboards).
- **A empresa contrata no Brasil?** Conferir se ela usa um Employer of Record: [Deel](https://www.deel.com/),
  [Remote.com](https://remote.com/).
- **Freelance:** [Upwork](https://www.upwork.com/), [Contra](https://contra.com/), [Workana](https://www.workana.com/).
- **Fora do Brasil (relocação):** [Relocate.me](https://relocate.me/), [Landing.Jobs](https://landing.jobs/),
  [EURES](https://eures.europa.eu/), [TokyoDev](https://www.tokyodev.com/), [Japan Dev](https://japan-dev.com/).
  A lista completa por país está no [facul.dev](https://www.facul.dev/pt/jobs).
