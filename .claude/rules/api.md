---
paths:
  - "apps/api/**"
  - "packages/contracts/**"
---

# API

Monólito modular. Cada módulo em `src/modules/` exporta rotas e services e é dono das suas tabelas; outro módulo
usa o service, não a tabela. Dependências entram pelo construtor e são montadas em `container.ts`. Services usam
Prisma direto, sem camada de repository.

## Rotas

- Rota protegida usa `requireAuth` em **`preValidation`**: depois do rate limit, antes da validação. Nunca em
  `onRequest` nem `preHandler`.
- Toda consulta a dado de usuário filtra por `userId`, que vem do token. Vaga inacessível responde 404.
- Erro é subclasse de `AppError` e sai como `{ error: { code, message, details? } }`.
- Método HTTP novo entra na lista do CORS em `app.ts`; `app.inject()` não acusa a falta.
- Helmet e rate limit são registrados na instância raiz; dentro de `app.register` só valeriam ali.

## Banco

- Tudo no schema `rumo`, nunca em `public`. SQL cru precisa escrever `rumo.tabela`.
- Tabela nova: `ALTER TABLE rumo."X" ENABLE ROW LEVEL SECURITY;` na mesma migration.
- Não desligar a Data API no painel do Supabase: desligada, ela enche a cota de logs. Fica expondo só o
  `public`, vazio.
- O banco fica longe (~150 ms por ida e volta): junte consultas independentes em `Promise.all`.
- Vaga é global (`jobs`, `companies`, `job_listings`); a relação com a pessoa fica em `user_jobs`.
- `users.id` é o `sub` do token, sem FK para `auth.users`. A API depende de `TokenVerifier`, nunca do SDK do
  Supabase.

## Regras de vagas

- Vaga em `user_jobs` nunca é apagada pela limpeza automática. Prazos e exceções em `jobs/domain/retention.ts`.
- Compatibilidade (`scoring/match`) e qualidade (`scoring/quality`) são independentes e calculadas na leitura,
  não gravadas. Mudou peso ou regra: suba a versão da nota.
- Editar uma busca refaz o filtro das vagas que ela já tinha.

## IA e currículos

- Chamada paga nunca é repetida sozinha.
- Fatos vêm do Perfil; texto da IA passa pela checagem em `resumes/domain/`. Texto editado pela pessoa só gera
  aviso (`check.ts`).
- PDF (`resume-pdf.ts`): sem ligaduras na fonte. Com elas, há leitor que extrai "Certifed" de "Certified".

## Testes

HTTP usa `buildTestApp()` (`test/helpers.ts`) com Prisma falso. `database-security.test.ts` lê o banco do `.env`,
só leitura, e é pulado sem `DATABASE_URL`.
