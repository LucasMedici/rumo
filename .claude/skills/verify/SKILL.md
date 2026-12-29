---
name: verify
description: Sobe uma cópia descartável do Rumo e testa o fluxo principal de ponta a ponta no navegador, como um usuário (entrar, Perfil, buscar vagas, triar, candidatar-se, importar, gerar, editar e baixar currículo). Usar antes de dizer que uma mudança está pronta, ou quando pedirem para testar, verificar ou conferir se o app funciona.
---

# Verify

Dentro do WSL, na raiz do repositório:

```bash
.claude/skills/verify/scripts/verify.sh          # tudo (~1,5 min)
.claude/skills/verify/scripts/verify.sh flow     # só o fluxo do usuário (~1 min)
.claude/skills/verify/scripts/verify.sh checks   # só lint, tipos, testes e builds (~30 s)
```

Durante o trabalho, rode a parte que a mudança afeta. Antes de dizer que terminou, rode tudo.

## O que ele faz

1. Lint, tipos, testes e builds.
2. Sobe um Rumo separado: Postgres temporário com todas as migrations, login simulado, API e web nas portas
   3100 e 3433 a 3435.
3. Percorre o app num navegador sem janela, com duas contas de teste.
4. Derruba tudo e apaga o banco temporário.

**Nada real é tocado.** Ele não lê `apps/api/.env`. As fontes de vagas e a OpenAI são simuladas
(`offline.mjs`), e qualquer outro acesso da API à internet é bloqueado. Não troque isso pelo banco real, por
uma conta real ou por "Buscar vagas" de verdade sem o usuário pedir: grava dados, apaga vagas antigas e pode
gerar cobrança.

Na primeira vez, instala as ferramentas em `~/.cache/rumo-verify`, fora do repositório.

## Como ler o resultado

- `FALHOU` traz o passo, o motivo e o caminho da imagem da tela. Abra a imagem antes de concluir.
- "Erros que o usuário talvez não veja" junta console, HTTP 5xx e log da API. Também contam como falha.
- Imagens e logs ficam em `~/.cache/rumo-verify/last-run/`. **Olhe as telas** `tela-*.png` e
  `celular-*.png` do que você mudou: há defeito que nenhum passo pega.

Descubra se o erro é do app ou do roteiro. Se um texto ou botão mudou de propósito, atualize o `flow.mjs`.
Nunca afrouxe um passo para esconder um defeito.

Ao relatar, separe o que quebrou, o que passou e o que não foi testado. Se o pedido era só verificar, mostre e
espere o ok antes de corrigir.

## O que ele não testa

- Login real (Google, GitHub, e-mails de confirmação e de senha).
- As fontes de vagas reais: se uma API mudar o formato, ele não percebe.
- A qualidade do texto da IA e o banco do Supabase.

Se a mudança for num desses pontos, diga que falta testar à mão.

## Quando mudar o app

Tela ou fluxo novo ganha um `step` em `scripts/flow.mjs`, escrito pelo que o usuário deve ver. Fonte nova ganha
uma resposta em `scripts/offline.mjs`.

## Problemas comuns

- **"a porta está em uso":** outra execução ainda está aberta. Não encerre processo que você não iniciou.
- **"web não subiu":** o Next só aceita um `next dev` por pasta. Se o usuário estiver com `pnpm dev` aberto,
  peça para fechar.
- **Migration falhou:** ela não funciona num banco vazio. Veja `migrate.log`.
