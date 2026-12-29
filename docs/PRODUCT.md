# Produto

> O que o Rumo é, para quem, o que nunca deve fazer e os fluxos que não podem quebrar.
> Tirado do código e dos documentos em 2026-12-28. O que o código não responde está em
> [A confirmar](#a-confirmar). Pendências ficam no [roadmap](roadmap.md), não aqui.

## Para quem é

- **Hoje:** uso pessoal do dono do projeto, com dados reais.
- **No código:** profissional de **tecnologia** que mora no **Brasil** e procura vaga no país ou remota no
  exterior. É o que as escolhas mostram: dicionário de 97 tecnologias, comunidades brasileiras de
  desenvolvedores no GitHub, "Onde" com Brasil e remoto internacional, telefone com `+55` fixo e vagas
  só para os EUA descartadas.
- **Depois:** talvez SaaS, só para a área de tecnologia (decidido em 2026-12-28). Todo dado de
  usuário já tem `user_id`, mas o app ainda não está aberto a outras pessoas.

## Que problema resolve

Procurar emprego é repetir a mesma busca em vários sites, garimpar vaga boa no meio de anúncio velho e
mandar o mesmo currículo para todas. O Rumo junta isso em três partes:

| Parte | Situação |
|---|---|
| **Vagas:** buscar em várias fontes, ver o que combina, acompanhar a candidatura | Pronta |
| **Currículos:** um por vaga, a partir do Perfil | Gera, edita, finaliza e baixa em PDF. Um padrão visual só |
| **Entrevistas:** simulação | Não existe; aparece como "Em breve" no menu |

## O que nunca deve fazer

**Vagas**
- Raspar site que proíbe: LinkedIn, Gupy, Indeed, Glassdoor, Wellfound, YC Work at a Startup. Só API
  oficial, feed ou integração autorizada.
- Esconder a origem. Toda vaga mostra a fonte, com link; as fontes exigem isso.
- Buscar sozinho. A busca só roda quando o usuário clica em "Buscar vagas".
- Apagar sozinho uma vaga que está em Minhas vagas.
- Juntar duas vagas na dúvida.

**Notas**
- Misturar as duas avaliações. **Compatibilidade** é a vaga comparada com o Perfil (0 a 100).
  **Qualidade** é o anúncio em si e aparece como selos, nunca como um segundo número.
- Mostrar nota sem os motivos.
- Chamar algo de "nota de ATS" sem dizer que é estimativa.

**Currículos**
- Inventar experiência, tecnologia, resultado ou certificação. Empresa, datas, formação, idiomas e
  certificados são copiados do Perfil, não escritos pela IA.
- Prometer que a checagem pega tudo. Ela cobre números, tecnologias conhecidas e senioridade; a tela
  manda ler antes de enviar.
- Repetir sozinho uma geração que falhou: ela pode já ter sido cobrada.
- Escolher o modelo de IA pelo usuário. Quem paga escolhe.

## Fluxos principais

A skill `verify` (`.claude/skills/verify/`) percorre estes fluxos como um usuário.

1. **Entrar.** E-mail e senha, Google ou GitHub. Cai em Descobrir, ou na página que tinha pedido.
2. **Montar o Perfil** (`/profile`). Cada seção salva sozinha. Alimenta a compatibilidade e os
   currículos.
3. **Criar uma busca** (`/searches`, "Filtros de busca"). Termos do cargo, senioridade, onde, modalidade
   e fontes.
4. **Buscar vagas.** Um botão, uma busca por vez. O painel mostra o andamento por fonte. Antes de buscar, o
   Rumo limpa vagas vencidas. Só é gravado o que combina com alguma busca.
5. **Triar em Descobrir** (`/discover`). Lista e detalhe lado a lado a partir de 1024 px; no celular, um de
   cada vez. Filtros ficam na URL. Salvar ou descartar, com "Desfazer" por 8 segundos.
6. **Candidatar-se.** Abre o site da vaga em outra aba; ao voltar, o Rumo pergunta "Você se candidatou?".
   Quem se candidata é a pessoa, no site da empresa. Por enquanto o Rumo **só redireciona**, não envia
   candidatura no lugar dela (decidido em 2026-12-28).
7. **Acompanhar** (`/jobs`, "Minhas vagas"). Status (Salva, Candidatei, Em entrevista, Proposta, Não
   avançou, Desisti), anotações com botão de salvar e histórico. Anotação não salva fica como
   rascunho da vaga até recarregar ou fechar a página, e o navegador avisa antes.
8. **Importar vaga à mão** (`/jobs/new`). Sempre cria uma vaga nova. Só quem importou edita.
9. **Gerar currículo.** Precisa de uma experiência no Perfil, chave da OpenAI e modelo escolhido em
   Configurações. **Cobra a conta OpenAI do usuário.** O resultado mostra o documento, o que foi
   descartado e o custo, se os preços foram informados.
10. **Editar, finalizar e baixar.** O currículo nasce rascunho. Editar muda só ele, não o Perfil; o texto da
    IA fica guardado para "Voltar ao original". Finalizar confere o que a pessoa escreveu contra o Perfil e
    **avisa, sem bloquear**. O PDF só libera depois de finalizar e não gasta IA. Editar um finalizado o
    devolve para rascunho.
11. **Liberar espaço** (`/storage`). Mostra quanto será apagado e pede confirmação.

## Regras que surpreendem

- "Remover da lista" apaga status, anotações e histórico daquela vaga.
- Editar uma busca refaz o filtro: vagas que não combinam mais saem de Descobrir.
- Pausar uma busca esconde as vagas que só ela encontrou.
- Edição de currículo não salva continua lá ao trocar de página, mas se perde ao recarregar (o navegador avisa).
- Vaga sem senioridade ou modalidade informada **passa** no filtro.
- Vaga publicada há mais de 30 dias não é gravada, salvo se vier do site de carreira da empresa.

## A confirmar

- Como o SaaS vai cobrar? Nada no código indica.
