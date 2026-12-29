---
paths:
  - "apps/web/**"
---

# Web

**Antes de escrever código Next.js, leia o guia em `apps/web/node_modules/next/dist/docs/`:** esta versão mudou
APIs. Cores, componentes e padrões de tela estão em `docs/DESIGN.md`.

- Organização por feature: `src/features/<feature>/{components,api.ts}`. Dados da API por TanStack Query.
- Chamadas por `authedApiFetch(path, schema)`, que valida a resposta com o schema do contrato.
- Quem lê a URL (`useParams`, `usePathname`, `useSearchParams`) precisa de `<Suspense>`. O `next build` falha sem
  isso; o `next dev` não avisa.
- Formulário valida com o schema do contrato e traduz a mensagem para português.
- Domínio externo novo (API, imagem, script) entra na CSP em `next.config.ts`.
- `proxy.ts` só redireciona; quem autoriza é a API.
- Mudança no `globals.css` que não aparece: pare o dev, apague `apps/web/.next` e suba de novo.
- Teste só de lógica pura; tela se confere pela skill `verify`.
