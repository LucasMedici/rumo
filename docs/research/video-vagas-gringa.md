# Vídeo: "5 Truques para Achar Vagas Gringas Escondidas (FORA DO LINKEDIN)"

> Ana Neri, YouTube, 28 min — https://www.youtube.com/watch?v=X46o4tA531Y
> Transcrito pela legenda automática em 2026-12-06. Aqui fica só o resumo, com as minutagens, e o que
> ele muda no Rumo. A transcrição completa não foi versionada (o conteúdo é da autora).

## Resumo

1. **Cargos que cresceram com a IA** (03:13–12:40). O "dev genérico", que só faz uma camada, perde vagas. Os
   cargos novos e os nomes com que aparecem:

   | Cargo | Também aparece como |
   |---|---|
   | Forward Deployed Engineer (FDE) | Deployment Engineer, Solutions Engineer, Applied AI Engineer |
   | AI Engineer | GenAI Engineer, LLM Engineer, Applied AI Engineer |
   | Agent Engineer | Agentic AI Engineer, AI Automation Engineer |
   | Design Engineer (design + front com design system) | Product Engineer, UI Engineer |

   A legenda automática diz "Flow Engineer" em 05:59; pelo contexto, é o FDE.
2. **LinkedIn por último** (12:40–14:46). A vaga nasce no ATS da empresa e só depois é republicada no LinkedIn,
   já com centenas de candidatos. Lá sobram vagas fantasmas, e "Remote" quase sempre quer dizer remoto nos EUA.
3. **Buscar direto no ATS** (14:46–20:59). Ashby, Greenhouse e Lever são os ATS que as startups de IA mais usam.
   Ela pesquisa no Google com `site:jobs.ashbyhq.com "forward deployed"` e o filtro "última semana", e mostra as
   APIs públicas sem login (Ashby com `includeCompensation=true` traz a faixa salarial; Lever em
   `api.lever.co/v0/postings/{empresa}`).
4. **Buscar cada nome do cargo** (20:59–23:07): quem busca um termo só perde boa parte do mercado.
5. **Focar na empresa, não na vaga** (24:10–25:12): listar de 30 a 50 empresas-alvo, conhecer o negócio de
   cada uma e conferir os sites de carreira uma vez por semana. Fonte de empresas: o diretório do Y Combinator.
6. **Ver se a vaga aceita brasileiro** (16:51 e 25:12–26:15):
   - Sinais bons: LATAM, South America, Brazil, Worldwide; "contractor" ou Deel/Remote.com (estrutura para
     contratar de fora).
   - Pode pular: "must be authorized to work in the US", "Remote US", "US time zones only".
7. **Sinais de vaga real** (26:15): faixa salarial publicada (algumas leis dos EUA obrigam), data recente no ATS
   (menos concorrência). Sem data e parada há meses = vaga fantasma.
8. **Currículos por linha de cargo** (15:50): 3 ou 4 versões (ex.: uma voltada a cliente, outra a Software
   Engineer).

## Comparação com o Rumo (2026-12-06)

| Ponto do vídeo | No Rumo |
|---|---|
| Buscar direto no Ashby, Greenhouse e Lever | ✅ Fonte `company-boards` (Ashby com `includeCompensation=true`) |
| Nomes dos cargos de FDE e AI Engineer | ✅ Quase todos nas buscas prontas 7 e 9 (`termos-de-vagas.md`) |
| Descobrir empresas | 🟡 Só o "Who is hiring" do HN. O Google proíbe consultas automáticas |
| Lista própria de empresas-alvo | 🟡 "Acompanhar empresas" no [roadmap](../roadmap.md) |
| Remoto que aceita o Brasil | ✅ Etapa 9 (2026-12-08): a descrição é lida (`hiring-region.ts`); selo "Aceita LATAM/Brasil", "Contrata via Deel"; vaga só para os EUA não é gravada |
| Salário, data e origem ATS como sinais de qualidade | ✅ Selos do Quality Score (etapa 9, 2026-12-08) |
| Agente que busca todo dia e avisa | ❌ Backlog (busca automática), por decisão do usuário |
| Currículos por linha de cargo | ❌ Módulo 2 (Resume Generator) |
| Busca pronta de Design Engineer | ❌ Não existe |

## Decisões (2026-12-06)

- Para o backlog: ler a descrição para ver se a vaga aceita o Brasil, termos novos nas buscas prontas e a lista
  de empresas-alvo (junto com o YC — ver `fontes-de-vagas.md`, seção F).
- Ordem das etapas: a **10** (Match Score) foi concluída em 2026-12-06; a próxima é a **9** (Quality Score), que deve usar
  os sinais dos itens 6 e 7 acima.
