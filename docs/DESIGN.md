# Design

> As cores, tamanhos e componentes que **já existem** e quando usar cada um. Levantado do código em
> 2026-12-28. Antes de criar um componente, procure aqui; antes de inventar um valor, use o da tabela.
> Fonte da verdade: `apps/web/src/app/globals.css` e `apps/web/src/components/`.

## Cores

Tema único escuro. O `<html>` tem a classe `dark` fixa. Use sempre o token, nunca a cor (`bg-card`, não
`#1e1e21` nem `bg-neutral-900`).

| Token | Valor | Quando usar |
|---|---|---|
| `background` / `foreground` | `#161618` / `#ececed` | Fundo da página e texto normal |
| `card`, `popover` | `#1e1e21` | Cartões; menus e diálogos |
| `primary` | `#23855a`, texto branco | A ação principal da tela, barras de progresso, ícones |
| `secondary` | `#27272b` / `#e4e4e7` | Selos neutros |
| `muted` / `muted-foreground` | `#222225` / `#a1a1aa` | Fundo discreto; texto de apoio e metadados |
| `accent` / `accent-foreground` | `#183a2a` / `#e3f4ea` | O que está **selecionado** ou ativo |
| `highlight` | `#c8f25c`, texto `#121410` | Sinal raro e com significado |
| `warning` | `#e5a83b` | Atenção sem alarme |
| `destructive` | `oklch(0.704 0.191 22.216)` | Erro e ação que apaga |
| `border` / `input` | `#2e2e33` / `#3a3a40` | Bordas; bordas de campo |
| `ring` | `#4cc38a` | Foco e **links verdes** |
| `sidebar-*` | fundo `#111113` | Só o menu lateral |

Regras:
- **`text-primary` só em ícone.** O contraste sobre o fundo é 3,9:1, baixo para texto. Link verde usa
  `text-ring`. Por isso, não use a variante `link` de `Button` e `Badge`, que é `text-primary`.
- **`highlight` nunca em bloco grande.** Hoje marca vaga "Nova", contagem de vagas novas, compatibilidade
  alta e status "Proposta".
- **Selecionado é `accent`, não `primary`.** Filtro ativo: `border-primary/60 bg-accent`. No menu, o
  `hover` é neutro para não parecer o item ativo.
- Os `chart-*` existem, mas nenhum gráfico os usa.

Fora do padrão hoje: `features/system/api-status.tsx` usa cores fixas (`bg-red-500`, `bg-amber-500`,
`bg-emerald-500`). As cores do logo do Google são da marca e ficam.

## Fontes

**Geist** em tudo. `font-mono` só para código: dica da chave de IA e nome de tabela.

| Uso | Classes |
|---|---|
| Título da página | `font-semibold text-2xl tracking-tight` |
| Subtítulo da página | `text-muted-foreground text-sm` |
| Seção | `font-semibold text-lg tracking-tight` (Perfil, Configurações) ou `font-medium` (dentro da vaga) |
| Texto normal | `text-sm` (o padrão do app) |
| Metadado | `text-muted-foreground text-xs` |
| Selo pequeno | `text-[11px]` |
| Número que muda ou alinha | acrescente `tabular-nums` |

`text-5xl` só existe na página inicial.

## Espaçamento e forma

- **Entre blocos da página:** `gap-6`. **Lista de cartões:** `gap-3`. **Campos de formulário:** `gap-4` ou
  `gap-5`. **Rótulo e campo, ícone e texto:** `gap-2` ou menos.
- **Miolo da página:** `px-4 pt-2 pb-10 md:px-8`, barra superior `h-12`.
- **Cantos** (base `0.625rem`): `rounded-xl` em cartões e painéis, `rounded-lg` em caixas internas e
  campos, `rounded-full` em selos e chips.

O layout não limita a largura; cada página define a sua:

| Largura | Páginas |
|---|---|
| `max-w-7xl` | Descobrir |
| `max-w-6xl` | Currículo aberto |
| `max-w-5xl` | Minhas vagas |
| `max-w-4xl` | Vaga aberta |
| `max-w-3xl` | Filtros de busca, Perfil, Configurações, Armazenamento, Currículos, importar e editar vaga |
| `max-w-sm` | Login e cadastro |

## Componentes base (`components/ui/`)

São shadcn sobre **Base UI**, não Radix. Para um link com cara de botão:
`<Button render={<Link href="…" />} nativeButton={false}>`.

| Componente | Quando usar |
|---|---|
| `Button` | `default`: a ação principal, uma por área. `outline`: as outras ações. `ghost`: ação discreta ou só ícone. `destructive`: confirmar que vai apagar |
| `Badge` | `secondary` para um fato (senioridade, fonte); `outline` para estado neutro ("Encerrada") |
| `Card` | Bloco de conteúdo ou formulário. `size="sm"` em coluna lateral |
| `Dialog` | Formulário sem sair da tela |
| `AlertDialog` | Confirmar algo que apaga dados, dizendo o que será perdido. **Nunca** um segundo clique no mesmo botão. Para um botão de apagar novo, use `ConfirmDelete` (`components/confirm-delete.tsx`), com `icon` próprio quando desfaz em vez de apagar |
| `DropdownMenu` | Escolher entre opções fora de formulário (status, ordem, filtros). Escolha única fecha ao escolher; múltipla continua aberta |
| `Alert` | Mensagem dentro de cartão. Em formulário, use `FormMessage` |
| `Switch` | Liga e desliga na hora, sem botão de salvar |
| `Skeleton` | Carregamento, no formato do conteúdo |
| `Sidebar` | Menu do app. Área nova é um item em `NAV` (`app-sidebar.tsx`) |

Tamanhos de `Button`: `lg` (36 px) no topo da página e em login, `default` (32), `sm` (28) dentro de
cartão, `xs` (24) na linha da lista. Só ícone: `icon`, `icon-sm`, `icon-xs`, sempre com `aria-label`.

## Formulários (`components/form/`)

Nunca monte rótulo, campo e erro à mão: use `FormField`, `SelectField`, `TextareaField` ou `CheckChips`,
que já ligam tudo para leitor de tela.

- Erro geral no topo com `FormMessage`; erro do campo embaixo dele, no lugar da dica.
- Obrigatório: `markRequired`.
- Valide com o **schema do contrato** e traduza a mensagem para português.
- Enquanto salva: botão desabilitado com o verbo ("Salvando…").

## Componentes do domínio

| Componente | Regra |
|---|---|
| `MatchBadge` | Alta em limão, média com borda, baixa com borda tracejada |
| `QualityBadges` | Até 3 selos, avisos primeiro. Nunca um número |
| `SkillChips` | Só no detalhe da vaga, nunca no cartão. Mostra o que a pessoa já sabe, está aprendendo ou quer aprender |
| `DiscoverItem`, `JobCard` | Cartão de vaga em Descobrir e em Minhas vagas |
| `JobDetail` | O mesmo componente no painel de Descobrir e na página da vaga |
| `TrackingPanel` | Status, anotações e histórico |
| `SectionCard`, `SectionDialog`, `EmptySection` | Toda seção do Perfil |
| `ResumeStatus` | "Rascunho" com borda, "Finalizado" preenchido |
| `ResumeEditor` | O currículo em campos, na ordem do documento. Ordem por botões; Salvar fixo embaixo |
| `ResumeDocument` | O currículo na tela. O PDF (`resume-pdf.ts`, na API) usa os mesmos textos, de `resume-format.ts` |
| `UsageBar` | Verde, amarelo acima de 70%, vermelho no nível crítico |

## Padrões de tela

- **Vazio:** `rounded-xl border border-dashed px-6 py-14 text-center`, ícone em `rounded-full bg-muted p-3`,
  título, uma frase e o botão do próximo passo.
- **Erro ao carregar:** caixa tracejada `p-8` com "Não foi possível…" e "Tentar de novo".
- **Cartão clicável:** link esticado (`after:absolute after:inset-0`) e botões por cima com `z-10`. Nunca
  botão dentro de link.
- **Coluna que rola:** precisa de `relative`, senão textos `sr-only` esticam a página.
- **Texto longo em grid:** use `grid-cols-[minmax(0,1fr)]` e `min-w-0`, senão o conteúdo alarga a página no
  celular.
- **Ícones:** `lucide-react`, `size-4` por padrão, `aria-hidden` quando há texto ao lado.
- **Textos:** português, frase curta, dizendo o que fazer.

## Inconsistências atuais

- O seletor de modelo de IA é um `<select>` próprio, não o `SelectField`.

## A confirmar

- O logo é provisório (bússola). Já existe um definitivo?
