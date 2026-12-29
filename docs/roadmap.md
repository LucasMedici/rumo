# Roadmap

Lista única do que fazer no Rumo, em ordem. Revisada em 2026-12-29, juntando o antigo `backlog.md`.

**Objetivo dos próximos meses:** ajudar o dono do projeto a achar emprego. Abrir para outras pessoas é
possibilidade, não meta.

**Como usar**

- Uma entrega por vez, de cima para baixo. Plano primeiro, código depois do ok.
- Surgiu algo novo? Entra aqui com o porquê, na seção certa. Se não ajuda no objetivo, não entra.
- Terminou? Sai da lista e vira uma linha em [Feito](#feito).

## 1. Agora: ajustes pequenos

- [ ] **Tirar as tecnologias do cartão da vaga** em Descobrir e Minhas vagas (`discover-item.tsx`, `job-card.tsx`).
  A lista está poluída. Elas continuam no detalhe da vaga.
- [ ] **Não perder a anotação ao trocar de vaga** (`tracking-panel.tsx`). Hoje o texto não salvo some sem aviso.
- [ ] **Fechar o menu depois de escolher** status ou ordem.
- [ ] **Logo do menu leva a Descobrir**, a página inicial, e não a Minhas vagas.
- [ ] **Textos errados:** os dois READMEs prometem vagas sem duplicatas, o que não existe; o botão de fechar das
  janelas diz "Close" para leitor de tela.

## 2. Próxima entrega: currículo pronto para enviar

Hoje o currículo é gerado, mas não dá para editar nem baixar.

- [ ] **Editar o texto** antes de exportar.
- [ ] **Exportar em PDF**, num **padrão único e simples, amigável a ATS**: uma coluna, texto selecionável, sem
  tabela, ícone ou foto.

**A decidir no plano:**

- PDF pela impressão do navegador (sem dependência nova) ou gerado na API (mais controle, mais peso).
- A edição altera a versão ou cria outra? E o que foi editado passa pela checagem contra invenções?

## 3. Depois: mock interviews

Simular entrevistas. No menu, aparece como "Entrevistas, em breve". **Ainda não há nada definido**: começa por
uma conversa de escopo, não por código.

**A decidir no plano:** texto ou voz; perguntas a partir da vaga, do currículo ou dos dois; idioma; que retorno a
pessoa recebe; custo por sessão na chave de IA do usuário; o que fica gravado.

## 4. Em seguida

- [ ] **Acompanhar empresas:** colar o link do site de carreira de uma empresa para as vagas dela entrarem nas
  buscas. Fica dentro de "Filtros de busca", sem tela nova (o `parseBoardUrl` já existe).

## Limites conhecidos

Não são tarefas. Viram tarefa se incomodarem no uso.

- **Currículo, o que a checagem não pega:** formação ou idioma citado só no resumo; descrição de projeto que não tem
  descrição no Perfil; troca de "40 mil" por "40 million". A tela manda ler antes de enviar.
- **Currículo, checagem rígida demais:** tecnologia citada só no "Sobre", junto de algo em estudo, não conta como
  experiência (marcar nas competências resolve); "2.0" e "2" contam como números diferentes.
- **Geração que falha depois da resposta da IA** já foi cobrada, e o Rumo não mostra esse gasto.
- **Banco fora do ar por mais de ~36 s durante uma busca:** ela fica aberta até reiniciar a API.
- **Vaga repetida entre fontes:** em 2026-12-08, nenhuma das 230 vagas se repetia. Juntar só se começarem a aparecer
  em Descobrir; na dúvida, não juntar.

## Se um dia abrir para outras pessoas

Será só para a área de tecnologia. Nada aqui é para agora.

- [ ] **Licenças das fontes de vagas.** Os termos foram lidos para uso pessoal. A Remotive, por exemplo, não permite
  exibir as vagas para captar cadastros.
- [ ] **Segurança:** resolver a lista de `docs/SECURITY.md` (fora do repositório).
- [ ] **Privacidade:** política, termos de uso, apagar a conta e exportar os dados (LGPD).
- [ ] **Domínio próprio**, pré-requisito dos quatro itens abaixo.
- [ ] **Deploy:** web na Vercel e API em container em `us-east-1`, junto do banco. Usar `TRUST_PROXY=true`,
  `CORS_ORIGIN` da web e a mesma `AI_KEYS_ENCRYPTION_KEY`.
- [ ] **E-mails:** SMTP próprio (Resend). O padrão do Supabase só entrega para a equipe do projeto. Modelos em
  português.
- [ ] **Login com Google e GitHub em produção:** apps separados dos de desenvolvimento, logo, e-mail de suporte e
  verificação de marca no Google.
- [ ] **Supabase:** URLs só do domínio de produção e avaliar o plano Pro. O Free pausa após ~1 semana sem uso e tem
  500 MB.
- [ ] **IA para quem não tem chave:** chave da plataforma com limite de uso, e como cobrar.
- [ ] **Apresentação:** logo definitivo, favicon e página inicial de verdade.
- [ ] **Uso por várias pessoas:** busca agendada e gravação das vagas em lotes.

O passo a passo detalhado está no histórico: `git show 598fca1:docs/backlog.md`.

## Decisões que continuam valendo

| Decisão | Por quê |
|---|---|
| A busca só roda pelo botão | Controlar quando roda e quanto o banco cresce |
| O Rumo só redireciona para a vaga; não se candidata pela pessoa | Decisão de 2026-12-28 |
| Cadastro de novos usuários desligado | Uso próprio |
| Um número só no cartão: a compatibilidade. A qualidade aparece como selos | Dois números confundem |
| As duas avaliações são calculadas na leitura, sem tabela | Baratas e nunca desatualizadas |
| Sem selo de "modelo recomendado" na escolha da IA | A OpenAI não informa preço pela API, e adivinhar pelo nome errou |
| O currículo sai no idioma da vaga, com no máximo 15 competências | Pedido do usuário e ajuste do primeiro teste |
| Vaga de site de carreira não expira pela idade | Só sai quando some da fonte ou vence |
| Empresas acompanhadas de forma automática, sem tela própria | Decisão de 2026-12-03 |
| Tema escuro único | Decisão de 2026-11-29 |

**Fontes avaliadas e deixadas de fora:** Adzuna (paga), Y Combinator (3 vagas úteis em 4.311), Get on Board e
RemoteOK (1 a 2 vagas por semana), Working Nomads, Programathor e Remotar. Detalhes em
[`research/fontes-de-vagas.md`](research/fontes-de-vagas.md) e
[`research/sites-de-vagas-manuais.md`](research/sites-de-vagas-manuais.md).

## Feito

Os números são os das etapas citadas nas pesquisas.

| Etapa | Entrega | Quando |
|---|---|---|
| 0 a 2 | Base do projeto, login (e-mail, GitHub e Google), vagas e importação à mão | 2026-11 |
| 3 e 4 | Fontes de vagas, buscas salvas, Descobrir, "Buscar vagas", limpeza e Armazenamento | 2026-11 |
| 5 | Texto e filtros em Descobrir | 2026-12-01 |
| 7 | Descartar, status, anotações e histórico | 2026-12-01 |
| 4.5 | Empresas descobertas pelo "Who is hiring" | 2026-12-03 |
| 8 | Tecnologias das vagas e Perfil | 2026-12 |
| 10 | Compatibilidade de 0 a 100, com motivos | 2026-12-06 |
| 9 | Selos de qualidade do anúncio | 2026-12-08 |
| — | Fonte Jobicy | 2026-12-08 |
| — | Perfil completo de carreira | 2026-12-09 |
| — | Chave de IA do próprio usuário | 2026-12-15 |
| — | Currículo gerado por vaga, com checagem contra invenções | 2026-12-22 |
| — | Consumo de logs do Supabase resolvido | 2026-12-23 |
| — | Skill `verify`, documentos do projeto e janela única para apagar | 2026-12-29 |

A etapa 6 (juntar vagas repetidas) foi adiada; ver [Limites conhecidos](#limites-conhecidos).
