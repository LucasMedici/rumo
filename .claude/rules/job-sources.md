---
paths:
  - "apps/api/src/modules/job-sources/**"
  - "apps/api/src/modules/ingestion/**"
  - "apps/api/src/modules/company-boards/**"
  - "apps/api/src/modules/searches/**"
  - "apps/api/src/modules/jobs/domain/**"
---

# Fontes de vagas e ingestão

Antes de integrar uma fonte: ler os termos, **conferir o preço na conta** e consultar
`docs/research/fontes-de-vagas.md`. Anote os termos no adapter e respeite o `minIntervalMs`.

## Fonte nova

1. Pasta em `job-sources/adapters/<fonte>/` com adapter, payload real em `__fixtures__/` e testes.
2. Registro em `createSourceRegistry` no `container.ts` (a ordem é a do painel).
3. `sourceKeys` e `searchSourceSchema` em `contracts/sources.ts`.
4. Rótulos em `web/src/features/searches/format.ts`.
5. Linha em `job_sources`, por migration.
6. Resposta simulada em `.claude/skills/verify/scripts/offline.mjs`.

## Regras

- **Mudou a normalização, ou uma regra de `jobs/domain/` que a fonte usa:** suba o `normalizationVersion` do
  adapter. Sem isso as vagas já gravadas são puladas como "sem mudança".
- O adapter pode devolver a mais; quem filtra é `searches/domain/criteria.ts`. Vaga que não combina com nenhuma
  busca não é gravada.
- Cada fonte é consultada uma vez por busca, com a união dos critérios. Uma busca por usuário de cada vez.
- Item com erro conta como falha e não para a execução. Toda etapa é idempotente.
- Descrição é sempre texto puro (`htmlToPlainText`), nunca HTML de terceiros.
- Na dúvida, não junte duas vagas.
