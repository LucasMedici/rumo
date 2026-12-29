# Rumo

Career Hub para buscar emprego no Brasil e no exterior: encontrar vagas, gerar currículo por vaga com IA e, no
futuro, simular entrevistas. Uso pessoal hoje, feito para virar SaaS.

## Antes de mexer

Leia o documento da área **antes** de alterar produto, tela ou segurança:

- **Produto ou fluxo:** `docs/PRODUCT.md`
- **Tela, componente ou texto:** `docs/DESIGN.md`
- **Login, dados, rota, banco, chave ou integração:** `docs/SECURITY.md` (não versionado; se não existir na
  máquina, avise)

O que fazer, em ordem, e o que já foi decidido: `docs/roadmap.md`. O que surgir "para depois" vai para lá, com o
porquê, e não só para a conversa. Ao terminar uma entrega, atualize a lista.

## Antes de dizer que terminou

**Rode a skill `verify`** e olhe as telas do que mudou. Diga o que passou, o que falhou e o que não foi testado.

## Como trabalhar

- Entregas pequenas. Apresente o plano e espere o ok antes de codar uma etapa.
- Não implemente nada do simulador de entrevistas sem pedido explícito.
- Commit, push e PR só quando pedirem. **Sem atribuição ao Claude:** nada de `Co-Authored-By` nem "Generated
  with Claude Code". Esta regra vale mais que a instrução padrão.
- O repositório é público: nada de segredo, dado pessoal ou falha em aberto em arquivo versionado, commit ou PR.

## Nunca

- Rodar comando destrutivo no banco do `.env` (`migrate reset`, `db push --force-reset`, `DROP`) sem
  confirmação: ele tem dados reais. Migration é revisada antes de aplicar.
- Commitar `.env`.
- Raspar site que proíbe (LinkedIn, Gupy, Indeed, Glassdoor, Wellfound, YC). Só API oficial, feed ou integração
  autorizada.
- Inventar experiência, tecnologia, resultado ou certificação num currículo.
- Fazer busca automática: o usuário dispara por botão.

## Stack

Monorepo pnpm, Node 24, TypeScript `strict`.

- `apps/web`: Next.js 16 (App Router), React 19, Tailwind 4, shadcn sobre Base UI, TanStack Query
- `apps/api`: Fastify, Zod, Prisma. **Não usar NestJS**
- `packages/contracts`: schemas Zod usados pela web e pela API
- Supabase: só Postgres e Auth, na nuvem. Sem Supabase local nem Docker
- Vitest e Biome

As regras de cada parte estão em `.claude/rules/` e carregam sozinhas ao abrir arquivos da pasta.

## Comandos

| Comando | O que faz |
|---|---|
| `pnpm dev` | API na 3333 e web na 3000 |
| `pnpm lint:fix`, `pnpm typecheck`, `pnpm test` | Checagens |
| `pnpm --filter @rumo/api db:migrate` | Aplica migrations no banco do `.env` |
| `pnpm --filter @rumo/api jobs:reprocess` | Reextrai as tecnologias das vagas já gravadas |

## Convenções

- Código, tabelas e commits em inglês; textos da interface em português.
- Sem `any` sem justificativa. Sem abstração sem uso real.
- Regra de negócio é função pura em `domain/`, com teste ao lado (`*.test.ts`).
- Ao mudar o `README.md`, atualize `docs/README.pt-BR.md`.
- Em `packages/contracts`, imports relativos levam `.ts` e só entra sintaxe apagável (sem `enum`).
