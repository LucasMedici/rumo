<h1 align="center">Rumo</h1>

<p align="center">
  <b>Vagas de tecnologia de várias fontes, comparadas com o seu perfil, em um só lugar.</b><br>
  Busque, salve as que valem a pena, acompanhe suas candidaturas<br>
  e gere um currículo para cada vaga.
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
  <a href="#o-que-ele-faz">O que ele faz</a> ·
  <a href="#de-onde-vêm-as-vagas">Fontes</a> ·
  <a href="#como-rodar">Como rodar</a> ·
  <a href="#código">Código</a> ·
  <a href="roadmap.md">Roadmap</a>
</p>

<p align="center">
  <a href="../README.md">English</a> · <b>Português (Brasil)</b>
</p>

<!-- Imagem: Descobrir, lista e vaga lado a lado (images/discover.webp) -->

## O que ele faz

### Busca uma vez só

Salve as buscas que interessam: cargo, senioridade, local e modalidade. Clique em **Buscar vagas** e o Rumo passa por
todas as fontes que você escolheu, mostrando o andamento de cada uma. Ele só guarda as vagas que combinam com alguma
das suas buscas.

<!-- Imagem: andamento da busca por fonte (images/search.webp) -->

### Mostra por que a vaga combina

Cada vaga recebe uma nota de 0 a 100 em relação ao seu perfil. As tecnologias pesam mais, depois vêm senioridade,
cargo, local e modalidade. Abra a vaga para ver de onde saíram os pontos e quais tecnologias faltam para você.

O anúncio em si recebe selos: é recente, mostra o salário, vem direto do site da empresa, tem mais de 30 dias, só
contrata nos EUA.

<!-- Imagem: nota com os motivos (images/match.webp) -->

### Acompanha as candidaturas

O Rumo abre a vaga no site original e você se candidata por lá. Na volta, ele pergunta se você se candidatou. Daí em
diante, o status, as suas anotações e o histórico ficam em um só lugar. Achou uma vaga em outro canto? Adicione à mão.

<!-- Imagem: Minhas vagas com status, anotações e histórico (images/jobs.webp) -->

### Gera um currículo para a vaga

O Rumo escolhe o que importa no seu perfil e escreve o currículo no idioma do anúncio. Ele usa a sua chave da OpenAI,
a única plataforma de IA aceita por enquanto, e
o modelo que você escolher, então **a OpenAI cobra de você por currículo**. Informe os preços do modelo e o Rumo
mostra o custo.

Empresas, datas, formação, idiomas e certificados são copiados do seu perfil. A IA não escreve essa parte. O Rumo
também confere os números, as tecnologias e a senioridade no texto que a IA escreveu. A checagem pode deixar algo
passar, então leia o currículo antes de enviar.

Ainda não dá para editar o currículo nem baixar em PDF. É o próximo item do [roadmap](roadmap.md).

<!-- Imagem: um currículo gerado (images/resume.webp) -->

## "Ele se candidata por mim?"

Não. Quem se candidata é você, no site da empresa. Ele também não busca sozinho: nada roda até você clicar no botão.

## De onde vêm as vagas

| Fonte | O que traz |
| --- | --- |
| Sites de carreira das empresas | Vagas publicadas no Greenhouse, Lever e Ashby. O Rumo descobre as empresas nos tópicos "Who is hiring" do Hacker News |
| [Himalayas](https://himalayas.app) | Vagas remotas abertas a quem está no Brasil |
| [Remotive](https://remotive.com) | Vagas remotas internacionais |
| [Jobicy](https://jobicy.com) | Vagas remotas da última semana, abertas à América Latina |
| GitHub | Comunidades brasileiras, como [backend-br/vagas](https://github.com/backend-br/vagas) e [frontendbr/vagas](https://github.com/frontendbr/vagas) |

O Rumo só usa APIs oficiais e feeds públicos. LinkedIn, Indeed, Glassdoor e Gupy ficam de fora porque não permitem
raspagem. Se a mesma vaga estiver em duas fontes, ela aparece duas vezes.

## Como rodar

Você precisa do [Node.js 24](https://nodejs.org/), do [pnpm](https://pnpm.io/) e de um projeto no
[Supabase](https://supabase.com/).

1. Baixe o código e crie os dois arquivos de configuração:

   ```bash
   git clone https://github.com/LucasMedici/rumo.git
   cd rumo
   pnpm install
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env.local
   ```

2. Preencha com os dados do seu projeto no Supabase:

   | Arquivo | Variável | O que colocar |
   | --- | --- | --- |
   | `apps/api/.env` | `DATABASE_URL` | Connect › Session pooler, com a senha do banco |
   | `apps/api/.env` | `SUPABASE_URL` | A URL do projeto |
   | `apps/api/.env` | `AI_KEYS_ENCRYPTION_KEY` | Só para os currículos. Descomente e use o resultado de `openssl rand -base64 32` |
   | `apps/web/.env.local` | `NEXT_PUBLIC_SUPABASE_URL` | A mesma URL do projeto |
   | `apps/web/.env.local` | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings › API Keys, a que começa com `sb_publishable_` |

3. No Supabase, ative o **Enforce SSL** (Database › Settings) e deixe só o schema `public` exposto na **Data API**
   (Project Settings › Data API). Nunca exponha o schema `rumo`.

4. Crie as tabelas e suba o app:

   ```bash
   pnpm --filter @rumo/api db:migrate
   pnpm dev
   ```

Abra <http://localhost:3000> e crie uma conta com e-mail e senha. Os botões do Google e do GitHub só funcionam depois
que você configurar esses provedores no Supabase.

### Primeiros passos

1. Preencha o **Perfil**. A nota e os currículos saem dele.
2. Crie uma busca em **Filtros de busca**.
3. Clique em **Buscar vagas** e veja os resultados em **Descobrir**.
4. Para gerar currículos, adicione sua chave da OpenAI e escolha um modelo em **Configurações**.

## Código

Um monorepo pnpm, todo em TypeScript.

| Pasta | O que tem lá |
| --- | --- |
| [`apps/web`](../apps/web) | A interface: Next.js, React, Tailwind e TanStack Query |
| [`apps/api`](../apps/api) | A API: Fastify, Zod e Prisma. Cada fonte de vagas tem o seu adapter |
| [`packages/contracts`](../packages/contracts) | Os schemas Zod que a web e a API compartilham |

O Supabase cuida do Postgres e do login. Antes de enviar uma mudança, rode `pnpm lint`, `pnpm typecheck` e `pnpm test`.
