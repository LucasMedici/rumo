# Backlog — pendências e melhorias

Lista viva de coisas para fazer "quando der tempo", fora do roadmap principal do MVP.
Cada item tem o **porquê** e **quando** faz sentido. Marque `[x]` ao concluir (ou remova).

> O roadmap do MVP fica no README. Aqui ficam melhorias, dívidas técnicas e ideias.

## 🔴 Antes de abrir para outros usuários / deploy

- [ ] **`AI_KEYS_ENCRYPTION_KEY` no servidor de produção** (2026-12-15). Criptografa as chaves de IA dos
  usuários. Usar **o mesmo valor** de todo lugar que acessa o mesmo banco (hoje está nos `.env` locais):
  com outro valor, as chaves salvas ficam ilegíveis e cada usuário precisa conectar de novo. Guardar no
  gerenciador de segredos do deploy, nunca no repositório. Trocar a chave exige um script que reabra e
  recriptografe as chaves (o formato `v1.` já prevê a troca).
- [ ] **Domínio próprio** (ex.: `rumo.com.br` no registro.br ou `.app`/`.com` na Cloudflare).
  Necessário para e-mail profissional e para o deploy. ~R$ 40/ano (`.com.br`) ou ~US$ 10–15/ano.
- [ ] **SMTP próprio no Supabase Auth com Resend.**
  O SMTP padrão do Supabase só entrega para membros da equipe do projeto e tem limite de poucos
  e-mails/hora — **outros usuários não recebem confirmação de cadastro sem isso**.
  Passos: cadastrar domínio no Resend → registros DNS (SPF, DKIM, DMARC) → Supabase
  *Authentication → Emails → SMTP Settings* → remetente `nao-responda@<dominio>`.
- [ ] **Templates de e-mail em pt-BR com a identidade do Rumo** (confirmação, recuperação de senha,
  troca de e-mail). Guardar o HTML versionado no repositório e aplicar no Supabase.
- [ ] **Deploy**: web na Vercel, API + worker em container (Railway/Fly.io/Render), apontando o domínio.
  Atualizar *Site URL* e *Redirect URLs* do Supabase Auth para o domínio de produção.
  Na API de produção: `TRUST_PROXY=true` (atrás do proxy da plataforma, senão o rate limit vê o IP do
  proxy para todo mundo) e `CORS_ORIGIN` com o domínio da web. Conferir os headers de segurança
  (CSP, HSTS) no domínio real e testar o login com Google/GitHub depois do deploy.
- [ ] **API na mesma região do banco** (2026-12-06): o Supabase está em `us-east-1`; da máquina do usuário cada ida e
  volta ao banco custa ~150 ms (o banco em si responde em ~1 ms). Hospedar a API em `us-east-1` derruba isso para
  ~1 ms por consulta. Já mitigado no dev: conexões mantidas por 5 min (abrir uma custava ~1 s) e `relationJoins` do
  Prisma (relações numa consulta só). O `relationJoins` ainda é preview no Prisma 7: conferir a cada atualização.
- [ ] **Publicar o login social com a identidade do Rumo** (GitHub e Google). Checklist detalhado
  na seção [Publicação do login social](#publicação-do-login-social) abaixo.
- [ ] **Revisar a configuração do Auth em produção** (a base foi revisada na etapa 1d, em localhost):
  - *Redirect URLs* só com o domínio de produção, de preferência restritas a `https://<dominio>/auth/callback**`
    em vez de `/**`.
  - **Enquanto o Rumo for de uso pessoal, desligar "Allow new users to sign up"** no deploy: o login
    com GitHub não passa por confirmação de e-mail, então qualquer pessoa com o link criaria uma conta.
  - **CAPTCHA (Cloudflare Turnstile)** no cadastro, login e recuperação de senha, para barrar bots
    quando o cadastro estiver aberto ao público (*Authentication → Attack Protection* + widget nos formulários).

### Publicação do login social

Hoje (2026-11) os dois provedores funcionam só em desenvolvimento: o OAuth App do GitHub está na conta
pessoal e o app do Google está em **modo de teste** (só os e-mails cadastrados como usuários de teste entram).

**Pré-requisitos (servem para os dois):**

- [ ] Domínio próprio e o app em produção (ver itens acima).
- [ ] **Logo** do Rumo em PNG quadrado (o Google pede 120×120 px, até 1 MB; o GitHub aceita imagem
  quadrada e permite escolher a cor de fundo do badge).
- [ ] **Páginas públicas de Política de Privacidade e Termos de Uso** no domínio (ex.: `/privacidade`
  e `/termos`). O Google exige a política para publicar.
- [ ] **E-mail de suporte no domínio** (ex.: `suporte@<dominio>`, pode ser só um encaminhamento
  para o Gmail via Cloudflare Email Routing).
- [ ] **(Opcional) Domínio personalizado no Supabase Auth** (ex.: `auth.<dominio>`, add-on pago).
  Sem ele, a tela do Google mostra "para continuar em **boyrsuqycecpsnvyxqtf.supabase.co**", que
  passa pouca confiança. Com ele, mostra o domínio do Rumo. Exige atualizar os callbacks nos dois provedores.

**GitHub** ([github.com/settings/developers](https://github.com/settings/developers)):

- [ ] Criar uma **organização** (grátis, ex.: `rumo-app`) e **transferir o OAuth App** para ela
  (*app → Transfer ownership*). A tela de autorização passa de "Rumo by LucasMedici" para "Rumo by rumo-app".
- [ ] Atualizar **logo**, **cor do badge**, **descrição** e **Homepage URL** (domínio de produção).
- [ ] Criar um **OAuth App separado para produção** (callback do projeto Supabase de produção ou do
  domínio personalizado) e manter o atual só para desenvolvimento.
- [ ] Gerar um **novo client secret** para produção e nunca reaproveitar o de desenvolvimento.

**Google** ([console.cloud.google.com](https://console.cloud.google.com), projeto `rumo-515900`, menu *Google Auth Platform*):

- [ ] **Branding**: nome `Rumo`, logo, e-mail de suporte, *Página inicial do app*, *Política de
  privacidade*, *Termos de serviço*, **domínios autorizados** (o domínio do Rumo) e contato do desenvolvedor.
- [ ] **Verificar a propriedade do domínio** no Google Search Console (exigido para domínios autorizados).
- [ ] **Clientes**: criar um cliente de produção com origem `https://<dominio>` e o callback de
  produção; manter o atual (com `localhost`) só para desenvolvimento.
- [ ] **Público-alvo → Publicar app** (status passa de *Teste* para *Em produção*).
- [ ] **Verificação de marca** do Google: como só pedimos escopos básicos (e-mail e perfil), não há
  verificação de escopos sensíveis, mas exibir **nome e logo** na tela de consentimento exige verificar
  a marca (*Central de verificação*). Leva alguns dias úteis; enquanto isso o login funciona sem o logo.

**Supabase:**

- [ ] Colar as credenciais de produção em *Authentication → Sign In / Providers* (GitHub e Google).
- [ ] *URL Configuration*: *Site URL* e *Redirect URLs* com o domínio de produção, sem `localhost`.

## 🟡 Antes de virar SaaS

- [ ] **Licenças das fontes de vagas para uso comercial.** Os termos permitem o uso pessoal, mas não um
  produto que gere receita: a **Adzuna** exige "licence agreement" para "any use in a product or service
  that generates revenue or leads"; a **Remotive** considera quebra de termos exibir as vagas para captar
  cadastros e oferece uma API privada paga para outros usos. Revisar os termos de cada fonte antes de
  abrir o Rumo a outros usuários (verificado em 2026-11-27).
- [ ] **Usuário de banco com privilégio mínimo** (`rumo_app`, acesso só ao schema `rumo`) em vez de
  conectar como `postgres`. Limita o estrago em caso de vazamento do `.env` ou falha na API.
- [ ] **Send Email Hook**: a API passa a enviar os e-mails de auth via Resend, com templates em React
  (React Email) e idioma do usuário — um layout único para todos os e-mails do Rumo.
- [ ] **Plano do Supabase**: o Free pausa o projeto após ~1 semana sem uso e tem 500 MB de banco.
  Avaliar o Pro quando houver usuários reais. O Pro também libera recursos de segurança do Auth:
  **bloqueio de senhas vazadas** (HaveIBeenPwned) e **limite de tempo / inatividade das sessões**.
- [ ] **Autenticação em dois fatores (MFA/TOTP)** opcional para os usuários (o Supabase Auth suporta
  TOTP no plano Free; precisa de telas de cadastro e verificação do código).
- [ ] **Cota de Log Ingestion da organização (1 GB/mês no Free, cobrada a partir do início de 2027)**.
  A cota é compartilhada entre todos os projetos da organização; em 2026-11 o projeto
  *finance-assistent* respondia por ~0,47 GB e o Rumo por < 0,01 GB. Investigar a origem no outro
  projeto (Logs Explorer) e, quando o worker com pg-boss existir (etapa 4), conferir que ele não gera logs.
  **Causa encontrada (2026-11-24):** Data API desligada faz o PostgREST logar `pg_pgrst_no_exposed_schemas`
  a cada ~30s. Solução: religar expondo só o `public`. Conferir no Rumo e no finance-assistent se o
  contador de logs do PostgREST zerou.
- [ ] **CSP mais estrita na web** (hoje sem nonce, com `'unsafe-inline'` em scripts, para manter as
  páginas estáticas): avaliar o SRI experimental do Next ou nonces quando houver conteúdo de terceiros.
- [ ] **Ingestão mais rápida**: hoje cada vaga faz várias idas e voltas ao banco (~1,5 s por vaga a partir do
  Brasil até o Supabase nos EUA; 17 vagas = 22–30 s). Processar em lotes (buscar hashes e listings de uma vez,
  `createMany`/transações por lote) quando as buscas passarem de algumas dezenas de vagas.
- [ ] **Testes de segurança do banco no CI** (hoje rodam só localmente): usar um banco de CI
  ou um segredo de leitura no GitHub Actions.
- [ ] **Painel de armazenamento só para o administrador** (decidido em 2026-11-29). Na etapa 4 entra um
  medidor do tamanho do banco (menu + página "Armazenamento") visível a qualquer usuário logado, porque
  só o dono usa o Rumo. Antes de abrir para outras pessoas: restringir ao administrador (papel no
  `users` ou lista de IDs no env) e, para os usuários, mostrar no máximo a contagem das próprias vagas.
- [ ] **Busca automática agendada (pg-boss)** — saiu da etapa 4 em 2026-11-29: o usuário prefere disparar as
  buscas por um botão, para controlar quando roda e quanto o banco cresce. Volta a fazer sentido com
  vários usuários (ninguém vai clicar por eles) ou se o dono quiser alertas de vagas novas. Quando voltar:
  worker separado (`worker.ts`), pg-boss no schema `pgboss` sem acesso de `anon`/`authenticated`.

- [ ] **IA para quem não tem chave própria** (2026-12-08). Os currículos usam a chave de IA do próprio usuário
  (Configurações → Conexões). Para abrir o Rumo a outras pessoas, oferecer uma chave da plataforma com
  limite de uso (e cobrança), e rever a privacidade: o perfil é dado pessoal (LGPD) e vai para o provedor
  de IA escolhido.

## 🔁 Etapa 6 — Deduplicação entre fontes (adiada em 2026-12-08)

- [ ] **Juntar a mesma vaga vinda de fontes diferentes** (uma vaga com vários `job_listings`; conservador: na dúvida,
  não fundir; fusões rastreáveis; funções puras em `jobs/domain/`). **Adiada por decisão do usuário:** em 2026-12-08,
  das 230 vagas do banco, **nenhuma** aparecia repetida entre fontes, e o Descobrir não tinha duplicatas (só 2 pares
  com o mesmo cargo na mesma empresa e na mesma fonte, que são vagas diferentes). **Fazer quando aparecerem vagas
  repetidas no Descobrir**, o que é provável depois de fontes que se sobrepõem (empresas do YC nos mesmos ATS,
  Jobicy/RemoteOK junto da Himalayas). Para medir: agrupar por `companies.normalized_name` + título normalizado
  (`words`) e contar grupos com mais de uma fonte.

## 🎨 Produto e interface

- [x] **Etapa de design — arquitetura e cores (2026-11-25).** Menu lateral de hub; tema claro (verde
  profundo + limão nos destaques) e escuro (grafite + limão como primária); alternância Claro/Escuro/Automático.
- [ ] **Identidade visual — o que falta**: logo/símbolo do Rumo (hoje um ícone de bússola provisório),
  tipografia (hoje Geist, padrão do template; avaliar uma fonte com mais personalidade), favicon e
  imagem de compartilhamento. Referências que o usuário citou: [lumiaclin.com.br](https://lumiaclin.com.br/),
  [hooby.com.br](https://hooby.com.br/), [abacatepay.com](https://www.abacatepay.com/).
- [x] **Decidir o tema principal (2026-11-29):** tema único escuro "Grafite + floresta" (grafite
  neutro, primária verde-floresta, limão só em destaques). O alternador Claro/Escuro/Automático saiu.
- [ ] **Tema claro (de volta, mais à frente)**: o usuário quer pensar nele depois. A paleta clara
  anterior e o alternador (`lib/theme.ts` + `lib/theme-script.ts`, script inline no `<head>` contra
  flash) estão no histórico do git antes do commit que removeu o tema claro. Ao voltar: tokens
  claros em `:root`, escuros em `.dark`, e tirar a classe `dark` fixa do `<html>`.
- [ ] **Perfil: telefone de outros países** (2026-12-09). Hoje o campo tem `+55` fixo e máscara brasileira.
  Quando houver usuário fora do Brasil: escolher o código do país (DDI) e usar uma máscara por país.
- [ ] **Perfil: cidades fora do Brasil** (2026-12-09). O autocomplete de local oferece os municípios do
  IBGE e os países; quem mora fora escolhe só o país. Uma lista mundial de cidades (GeoNames) resolveria.
- [ ] **Currículos: editar, exportar PDF e outros modelos** (2026-12-23). A geração por vaga está
  pronta. Falta editar o texto, exportar em PDF e ter mais de um visual (ex.: clássico para ATS e
  moderno). Opções e decisões em aberto: `docs/roadmap.md`, seção "Depois: editar, exportar PDF e
  modelos de currículo".
- [ ] **Currículos: registrar o custo das gerações que falham** (2026-12-23, decisão do usuário: depois). Quando a IA
  responde mas o currículo não pode ser salvo (resposta fora do formato, falha do banco), os tokens já foram cobrados
  e o Rumo não mostra esse gasto. Precisa de lugar no banco (tabela ou coluna nova, com migration).
- [ ] **Currículos: o que a checagem ainda não confere** (2026-12-23). O resumo pode citar uma formação ou um idioma que
  o Perfil não tem; projeto sem descrição no Perfil recebe um texto só da IA; multiplicador de número passa ("40 mil" →
  "40 million"). A tela pede para ler antes de enviar. Fazer se aparecer um caso real.
- [ ] **Currículos: checagem rígida demais em alguns casos** (2026-12-23). Tecnologia citada só no "Sobre", numa frase que
  também fala de estudo ou interesse ("Trabalho com Python e estou estudando Kafka"), não conta como experiência, e o
  texto da IA volta ao original. Marcar a tecnologia nas competências resolve. Também: "2.0" e "2" (ou "1,50" e "1.5")
  contam como números diferentes. Regras em `resumes/domain/facts.ts`.
- [ ] **Anotação não salva se perde ao trocar de vaga** (2026-12-23), sem aviso. Avisar, ou salvar sozinho
  (`tracking-panel.tsx`).
- [ ] **Buscas com o banco fora do ar** (2026-12-23, `ingestion-runner.ts`). Fora por mais de ~36 s, a busca fica aberta
  até reiniciar a API. E se a fonte falha e gravar o último bloco de vagas também falha, o erro da fonte se perde.
- [ ] **i18n da interface** (pt-BR / en).
- [ ] **Landing page** de verdade na home (`/`).

## 🔎 Fontes de vagas (depois do MVP)

- [ ] **Import manual com preenchimento automático pelo link**: ao colar a URL da vaga, ler os dados
  estruturados da página (`schema.org/JobPosting` em JSON-LD, que ATS como Greenhouse, Lever, Gupy e
  o próprio LinkedIn costumam publicar) e preencher o formulário. Respeitar termos de uso: só a página
  que o usuário colou, sob demanda.
- [ ] **Import manual com IA**: colar o texto da vaga e um LLM separa cargo, empresa, senioridade,
  modalidade, salário e requisitos. Útil também para extrair skills (etapa 8).

- [ ] **Adzuna exige plano pago** (confirmado em 2026-11-27: cerca de 5.000/mês; a camada grátis é só para avaliação).
  Reavaliar se a cobertura das fontes gratuitas (Remotive, GitHub Issues, Himalayas/RemoteOK, ATS) não for
  suficiente. Antes de integrar qualquer fonte, conferir os termos **e** a página de planos da conta, não só a
  documentação. O adapter não foi implementado.
- [ ] **Cobertura da Remotive é pequena** (2026-11-27): a categoria *Software Development* tinha só 17 vagas, e
  com categoria definida o termo de busca não filtrava (typescript, node.js e node trouxeram as mesmas 17,
  incluindo vagas fora de tecnologia). Somar outra fonte internacional gratuita (Himalayas ou RemoteOK) e
  usar o Quality/Match Score para filtrar o ruído.
- [ ] **Filtros do Descobrir — o que ficou para depois** (etapa 5, 2026-12-01): filtro "Com salário" (só 3 de 62
  vagas informavam salário) e ordenar por salário (moedas e períodos diferentes); busca também na descrição
  (full-text com `tsvector` + `unaccent`: hoje o texto procura só em cargo e empresa, para evitar ruído). O texto e o
  "Onde" são aplicados em código sobre as candidatas (volume pequeno pela retenção); se o Descobrir passar de
  alguns milhares de vagas, levar para o banco (colunas normalizadas / `pg_trgm`).
- [ ] **Empresas-alvo: colar link e ignorar** (2026-12-03; reforçado em 2026-12-06): a etapa 4.5 deixou as empresas
  automáticas, sem tela (decisão do usuário). Ficaram de fora: colar o link do site de carreira de uma empresa específica
  e ignorar uma empresa que só traz ruído. O vídeo resumido em `docs/research/video-vagas-gringa.md` recomenda justamente
  manter uma lista de 30 a 50 empresas-alvo e conferir toda semana: é o "colar link" com uma lista. Entra dentro de
  "Filtros de busca" (o `parseBoardUrl` já existe), sem virar uma tela de Empresas.
- [ ] **Descoberta de empresas: mais fontes e controle persistente** (2026-12-03): hoje só o "Who is hiring" do HN, com
  o limite de 1x por semana guardado em memória (reiniciar a API libera uma nova procura). Ideias: Common Crawl (milhares
  de boards, muito ruído), guardar a data da última procura no banco, e desativar sozinho empresas que passam semanas
  sem vagas que batem com as buscas (cada empresa ativa é um download por busca).
- [ ] **Empresas do Y Combinator na descoberta** (pesquisado em 2026-12-06; **testado em 2026-12-08 e adiado**,
  detalhes em `docs/research/fontes-de-vagas.md`, seção F). O experimento achou 216 empresas confirmadas nos ATS
  (4.311 vagas), mas **só 3 vagas** servem para as buscas do usuário (Brasil ou remoto aceitando o Brasil): o
  "Remote" do YC é quase sempre remoto nos EUA. Retomar só se o usuário quiser vagas com relocação ou se aparecer
  um jeito barato de filtrar por região antes de testar os ATS. Se retomar: confirmar pelo domínio **exato**
  (`publicWebsite` do Ashby, link na página do board ou domínio no texto das vagas), nunca pelo nome do domínio.
- [ ] **Workable e Teamtailor como sites de carreira** (2026-12-09, da lista do facul.dev). Hoje o Rumo lê só
  Greenhouse, Lever e Ashby. O Workable (`apply.workable.com`) é comum em empresas da América Latina e o Teamtailor
  é usado pela Jobsity, por exemplo. Antes: conferir se há endpoint público de vagas e os termos de cada um, e medir
  quantas empresas que contratam no Brasil usam cada um.
- [ ] **Get on Board e RemoteOK** (testadas em 2026-12-09, `docs/research/sites-de-vagas-manuais.md`): APIs ok, mas
  renderam ~1–2 vagas por semana para as buscas do usuário. Integrar só se faltar vaga no uso diário.
- [ ] **Quality Score: próximos sinais** (etapa 9, 2026-12-08). A v1 mostra selos (salário, direto da empresa, recente,
  contrata de fora, parada há mais de 30 dias, só EUA). Ideias, se fizer falta: filtro "Esconder vagas com aviso" no
  Descobrir; "per hour"/"$X/hr" como sinal de gig; descrição muito curta; "no visa sponsorship" (ficou de fora por ser
  ambíguo: aparece em vagas remotas que contratam na LATAM). Vagas "só EUA" gravadas antes da etapa 9 continuam no
  banco com o selo de aviso (nenhuma na data); a busca não grava novas.
- [ ] **Chave da Himalayas** (opcional, grátis em himalayas.app/signup/developer): sem chave os limites não são
  publicados; com chave, 60 req/min. Configurar `HIMALAYAS_API_KEY` se aparecer erro 429 nas buscas.
- [ ] **Ingestão de alertas por e-mail** (LinkedIn, Gupy, Indeed, Glassdoor) — o único caminho limpo para
  LinkedIn e Gupy (ver `docs/research/fontes-de-vagas.md`, seção C). Desenho recomendado: filtro no Gmail →
  encaminha para um endereço do Rumo no Cloudflare Email Routing → Worker extrai cargo, empresa, local e link →
  API. Não seguir os links automaticamente (viraria scraping). Precisa do domínio próprio; capturar e-mails
  reais de exemplo antes de implementar. Combinado com o usuário em 2026-11-27: fica para mais à frente.
- [ ] **Extensão de navegador** "Salvar no Rumo" para capturar a vaga que você está vendo.
- [ ] **Adapter Gupy opcional** (endpoint não oficial; só após ler os termos de uso; desligado por padrão).
- [ ] **Robôs para sites específicos**: avaliar site a site (termos de uso + robots.txt), como
  adapters opcionais. LinkedIn/Indeed/Glassdoor estão fora (proibido nos termos).
- [ ] **Match semântico com embeddings** (`pgvector`) e análise por LLM sob demanda para as vagas do topo.
- [ ] **Match Score: mais sinais e pesos editáveis** (etapa 10, 2026-12-06). Com as buscas já filtrando senioridade,
  local e modalidade e um perfil com muitas tecnologias, quase todas as vagas ficam com nota alta (mediana ~88 nas 85
  vagas reais); o usuário achou ok manter. Sinais que separariam mais, quando o perfil ganhar os campos: nível de
  inglês exigido, anos de experiência pedidos, faixa salarial pretendida. A nota é calculada na leitura (sem tabela) e
  os pesos são uma constante versionada (`MATCH_SCORE_VERSION`); criar `scoring_configs`/`job_match_scores` só se os
  pesos virarem editáveis na tela ou o volume pedir ordenação no banco.
