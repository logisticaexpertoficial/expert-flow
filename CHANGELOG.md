# Histórico de versões

## [0.16.0] - 2026-12-29

- Interface em português do Brasil (padrão) e em inglês, nas quatro rotas e na página 404. O seletor **PT | EN** fica na página inicial, na navegação do editor (no celular, no menu "Mais ações"), no relatório e na visão compartilhada.
- Sem escolha salva, um navegador em inglês abre em inglês; os demais idiomas abrem em português. A escolha no seletor vence e fica guardada só naquele navegador. Visitar a página não grava nada.
- Idioma da página (`lang`), título e descrição acompanham a troca. O HTML publicado continua em português.
- Os valores continuam em reais (BRL), com as mesmas fórmulas e o mesmo formato de arquivo. O que a pessoa digita e o conteúdo dos modelos prontos não são traduzidos; a leitura de rascunho e a IA continuam feitas para textos em português.
- Novos testes conferem que os dois idiomas têm as mesmas chaves e variáveis, sem texto vazio.

## [0.15.0] - 2026-12-29

- README em inglês ([README.en.md](README.en.md)), com o mesmo conteúdo do README em português, que continua sendo o principal.
- Licença dupla: MIT OR Apache-2.0, à escolha de quem usa. Novos arquivos `LICENSE-MIT` e `LICENSE-APACHE`; o `LICENSE` segue com o texto MIT.

## [0.14.2] - 2026-12-29

- Corrige um erro de hidratação intermitente (React #418) que podia aparecer quando um arquivo da página chegava depois do início da hidratação. O conteúdo da página agora fica dentro de um fragmento no provedor de diálogos.
- Novo teste de tela que atrasa esses arquivos de propósito e confere que as quatro rotas hidratam sem erro.

## [0.14.1] - 2026-12-29

- Corrige uma corrida no teste de tela do relatório e do link compartilhado no celular, que falhava no CI quando o link ainda estava sendo recalculado.
- Notas da release v0.14.0 substituídas pela versão final.

## [0.14.0] - 2026-12-29

Lote nota 10 (PT-BR), em seis frentes.

### Base de qualidade

- Página 404 em português e textos da interface sem termos em inglês, com novo [guia de estilo](docs/guia-de-estilo-ptbr.md) e glossário ampliado.
- No celular, o cabeçalho da página inicial fica sempre em duas linhas e não cobre a seção aberta.
- Os botões de zoom da prévia de modelos aparecem em português.
- O arquivo de backup do modelo de armazém foi regenerado e pode ser importado, com os termos em PT-BR.

### Documentação

- Cinco [guias de uso](docs/guias/visao-geral.md) e README com índice, rotas, atalhos, backup e restauração.
- Documentos de arquitetura, produção, formato de arquivo e design revisados.

### Ajuda e acabamento

- "Ajuda e guias" dentro do app, com atalhos de teclado.
- Prévia da página inicial ao compartilhar o endereço, `robots.txt` e `sitemap.xml`.
- O relatório e o link compartilhado cabem na largura do celular.

### Acessibilidade

- Ajustes com referência na WCAG 2.2 AA nas quatro rotas: "Pular para o conteúdo", foco devolvido, contraste, movimento reduzido e anúncios no desenho. O que foi e o que não foi verificado está em [docs/acessibilidade.md](docs/acessibilidade.md).

### Arquivos e uso sem internet

- O app abre sem internet depois da primeira visita e avisa "Nova versão disponível", sem recarregar sozinho.
- Manifest e ícones do app.
- JSON Schemas do backup e do compartilhamento em [docs/schema/](docs/schema/backup.schema.json).

### Comunidade e padronização

- A marca aparece sempre como LogisticaExpert.
- Os arquivos de backup baixados passam a se chamar `expert-flow-*`. Backups antigos `blueprint-*.json` continuam abrindo.
- Licenças de terceiros em [ATTRIBUTION.md](ATTRIBUTION.md); guia de contribuição, política de segurança e modelos de pull request e issue revisados.

## [0.13.0] - 2026-12-28

Página inicial.

- `/` agora é a página oficial do Expert Flow, com o que a ferramenta faz, os modelos prontos e a explicação sobre privacidade. O editor passou para `/app`.
- `/app?modelo=<id>` abre um modelo pronto como cliente novo, sem alterar o que já está salvo; repetir o endereço reabre a mesma cópia enquanto ela não for editada nem renomeada; depois disso, entra uma cópia nova.
- `/app?novo=1` abre um cliente em branco.
- Quem já tem dados neste navegador vê "Continuar meu trabalho" na página inicial.
- O login da IA passa a voltar para `/app`.

## [0.12.2] - 2026-12-25

Entrega sem surpresas.

- No comparativo, valores de 6 e 7 dígitos cabem dentro do quadro, na tela e no PDF.
- O rodapé do PDF não vai mais sozinho para uma página extra.
- No desenho do PDF, conectores sem origem nem destino em comum não correm mais colados.
- Na tabela de horas do PDF, o nome da atividade e os números ficam na mesma linha.
- No link compartilhado aberto no celular, ampliar mantém o começo do fluxo na tela, e o aviso "Este é o começo do fluxo" só aparece enquanto o começo está visível.
- O cabeçalho da fase não usa letra ilegível: a linha que não couber fica oculta e a diferença contra o Atual continua na dica.
- Os rótulos "SIM" e "NÃO" mudam de lugar quando outra linha ou seta passaria por cima deles.

## [0.12.1] - 2026-12-25

Acabamento sem colisões.

- No PDF, o card com cargo em duas linhas ganha altura: o cargo não encosta mais no valor em R$.
- Os conectores desviam dos nomes de Decisão, início e fim.
- Conectores sem origem nem destino em comum ficam mais afastados, inclusive nos cantos.
- No link compartilhado aberto no celular, o desenho começa em um trecho legível, avisa que continua e tem visor mais alto ao ampliar.
- O mapa no celular abre no evento de início, com pelo menos duas atividades inteiras.
- O cabeçalho da fase cabe na altura dela, mesmo com o nome em duas linhas.
- No relatório, a lista de oportunidades informa o recorte ("5 de 6"), os gráficos usam "Pessoas" e o percentual dos equipamentos é o mesmo em todas as páginas.
- Tabelas de custo do PDF com fonte maior e tabela de horas alinhada.

## [0.12.0] - 2026-12-25

Entrega compacta e fluxo completo.

- Conectores sem origem nem destino em comum não correm mais colados um no outro.
- Controles de zoom e miniatura têm espaço reservado em qualquer largura, quando cobririam o desenho.
- Relatório com custos mais compacto: valores do "Custo por modo" na própria legenda, tabelas de custo menores na impressão e sem margem extra após quebra de página.
- As oportunidades mostram o modo de execução de cada atividade.
- No desenho do PDF, a volta não cruza o ramo "SIM" do card de onde sai.
- No celular, a lista mostra a condição da decisão e o mapa abre no começo do fluxo, em tamanho de leitura.
- O link compartilhado ajusta a altura do visor ao desenho e põe fluxo e cliente no título da página.
- Cargos inteiros nos cards do desenho, seletor de tipo sem corte, "pessoa" e "pessoas" concordando com o número e modelos prontos sem termos em inglês.

## [0.11.2] - 2026-12-25

Leitura sem ambiguidade.

- As ligações do desenho não atravessam mais os cards, nem o de origem nem o de destino.
- O modo de execução "Pessoa no sistema" passa a se chamar "Assistida pelo sistema"; "Pessoa no sistema" fica só para o tipo de atividade.
- O indicador "Atividades com pessoa" passa a se chamar "Atividades manuais ou híbridas", com a mesma conta.
- No PDF, o "Total / mês" do comparativo aparece uma única vez, e as oportunidades e a regra de pontuação não se repetem.
- A tabela de oportunidades tem colunas espaçadas e não deixa cabeçalho solto no fim da página.
- As alças de Decisão e Subprocesso ficam ocultas em repouso, como as demais.
- O relatório sem valores aberto pelo consultor não se apresenta mais como versão compartilhada.
- O PDF do relatório recebe no título o nome do fluxo e do cliente.
- Sem avisos de função obsoleta no console, enquadramento com reserva para os controles de zoom e texto do modelo de expedição em português.

## [0.11.1] - 2026-12-24

- Os eventos de início e fim exibem o nome abaixo do círculo, com quebra entre palavras.
- Os detalhes do fluxo incluem os rótulos de decisão completos no link compartilhado e no relatório.
- A impressão A4 em paisagem agrupa os detalhes em duas colunas para evitar páginas quase vazias.
- As alças de início e fim aparecem ao passar o mouse, selecionar o evento ou ativar o modo de conexão.

## [0.11.0] - 2026-12-23

- O celular abre as atividades em lista, com edição por toque e acesso direto ao mapa, à comparação e à entrega.
- O modo Pessoa no sistema usa o mesmo nome em toda a interface. As decisões usam cores neutras.
- O link compartilhado permite ampliar, arrastar e ajustar o desenho. O relatório traz detalhes para leitura em A4 e alerta sobre nomes de exemplo.
- Os modelos indicam o cliente de destino e a entrega distingue os arquivos com e sem valores em R$.

## [0.10.4] - 2026-12-23

- Início, Fim e decisões mostram o nome fora da forma (embaixo do círculo, em cima do losango), em fonte de leitura normal.
- As ligações desviam dos cards e o rótulo (SIM, NÃO, passagem) vai para um trecho livre da linha.
- Com um card selecionado, legenda e dica saem da frente; o vizinho direto do card (ex.: o Fim) continua à vista ao abrir o painel.
- Relatório: sem a barrinha de rolagem na capa, cards do desenho na altura do conteúdo e pontos abertos do desenho em "Antes de entregar".
- Nome padrão ("Atividade 7") vem selecionado ao clicar no campo; valores em R$ nos campos com 2 casas; nome do equipamento não parte palavra; "Dispensar" a faixa de backup vale para a sessão.

## [0.10.3] - 2026-12-23

- O custo abre recolhido. O Atual traz um atalho para o Proposto, que detalha a economia mensal. A Visão do cliente explica as parcelas do resultado.
- O desenho considera o espaço dos painéis e mantém os nomes das fases visíveis. As alças aparecem ao interagir com a atividade.
- Cabeçalho compacto, aviso único de cópia de segurança e cores distintas para ações de IA.

## [0.10.2] - 2026-12-23

- O desenho abre enquadrado e libera os cards cobertos após a edição. Excluir um elemento intermediário reconecta o caminho.
- A barra superior se adapta à largura disponível. Os selos indicam atividades novas em qualquer zoom e o aviso de desfazer não reaparece ao voltar do relatório.
- Ajustes na validação de campos, na calculadora de custo por hora e nos diagnósticos e indicadores do relatório.

## [0.10.1] - 2026-12-22

**IA à vista e celular real**

### IA

- Botão **Conectar IA** no topo (no celular, **IA**), com um ponto verde quando conectada, e o item **Conectar IA / API** no menu do celular. A conexão abre direto, sem passar pelo Rascunho.
- Quem já tem uma chave do OpenRouter pode colá-la. Ela só é guardada depois de o OpenRouter confirmar.
- **Sugestões** passa a usar uma lâmpada: o brilho fica só para a IA.
- A volta do login sem o `state` pedido, ou com outro, é recusada antes de qualquer troca de chave.

### Celular

- O custo virou uma pílula de uma linha: total no Atual; economia e percentual no Proposto. O toque abre os detalhes em uma folha inferior.
- A tela usa a altura visível de verdade. Antes, a barra de endereço do navegador cortava a barra de baixo e o botão Enquadrar.
- A barra de baixo fica sempre em uma linha, com o seletor de estado dentro dela e longe da marca do React Flow.
- De longe, a economia de cada atividade aparece dentro do card, sem cobrir o conector nem o vizinho.
- Em telas de menos de 390 px, Sugestões vai para o menu.

### Corrigido

- Enquadrar não deixa mais o Fim embaixo de "Conectar" e "Ver como cargo".
- Início, Fim e Subprocesso novos nascem perto do que está à vista, e não no canto do desenho.
- A calculadora de custo/hora recusa valores negativos ou exagerados e diz qual é o limite.
- Em janelas baixas, o card de custo rola por dentro.

As fórmulas, os dados salvos, os backups e os links não mudam.

## [0.10.0] - 2026-12-22

**IA opcional no Rascunho**

- **Organizar com IA** (Rascunho a partir de texto): transforma conversa, transcrição ou anotação no formato que o app já lê, e lista o que falta perguntar. A prévia e a revisão continuam as mesmas; nada entra no desenho sem confirmação.
- **Conectar em um clique** com a conta do próprio usuário no OpenRouter. Sem servidor. A chave some ao fechar a aba, a menos que a pessoa marque "Lembrar neste computador", e nunca entra em backup, link ou `.obp`.
- **Números conferidos:** tempo, volume ou responsável que não esteja no texto original é descartado e vira pergunta. A IA não calcula custos.
- **Privacidade:** o texto exato aparece antes de cada envio; valores em R$, e-mails, telefones, CPF e CNPJ são ocultados; o pedido exige provedores que não guardam dados.
- A política de segurança (CSP) passa a permitir conexão com `https://openrouter.ai`, e só com ele.
- `scripts/avaliar-ia.ts` mede a qualidade com 10 relatos fictícios. Veja [docs/ia.md](docs/ia.md).

- Celular: no Rascunho, a prévia não cobre mais o campo de texto.

Sem conectar a IA, tudo funciona como antes, inclusive offline.

### Caixa da atividade refeita

- Uma linha para cada coisa (Responsável, Participam, Equipamentos, Sistemas), já com os nomes vinculados à vista. A lista abre no próprio lugar, com busca sem diferença de acento.
- Quem não está no cadastro pode ser criado ali mesmo. Para um cargo novo, a caixa pede o R$/h. Um só Desfazer tira o cadastro e o vínculo.
- Responsável e participantes são escolhas separadas. Tirar o responsável não promove mais outra pessoa sozinho: o custo fica incompleto até a escolha.
- O modo de execução fica sempre visível. O painel lateral, a edição no card e o celular usam a mesma caixa (`VinculosAtividade`).
- "Recursos" passa a se chamar **Equipamentos** na tela, com ícone de chave. Dados salvos, `.obp`, links e fórmulas não mudam.

### Celular

- O nome do fluxo aparece por inteiro embaixo do desenho, em vez de cortado no topo.
- O aviso de backup ocupa uma linha. A folha da atividade ficou mais compacta, com o custo sempre à vista.
- "Mais elementos" mostra o nome de cada elemento, e não só o ícone.
- Um elemento recém-criado não fica mais escondido atrás da folha.
- Os cadastros mostram os nomes inteiros. Na tabela, a edição em lote só aparece depois de selecionar uma linha.

### Corrigido

- A tecla Espaço voltou a acionar botões em toda a página (o desenho a capturava).
- Em notebooks, o estado do salvamento não fica mais por cima dos botões do topo, e o nome do fluxo voltou a aparecer.
- A edição no card cabe inteira na tela, mesmo com uma lista aberta.

## [0.9.0] - 2026-12-22

**Números confiáveis e entrega sem surpresa**

### Corrigido
- **Números no padrão brasileiro em todos os campos.** "1.000" em Vezes/mês era lido como 1, e "1.200" em custo/hora como R$ 1,20, sem aviso. Agora há um único leitor (`lerNumero`), usado também pelo rascunho por texto.
- Valores negativos, texto e números absurdos (ex.: 999999999999) mostram o motivo ao lado do campo. Ao sair, o campo volta ao último valor válido: o que aparece é o que entra na conta.
- Rascunho: "Se der errado, volta ao passo 2" vira só a ligação de retorno. Antes criava uma caixa falsa que voltava e também seguia adiante. O passo citado é o número escrito na lista; se não existir, há aviso.
- Atividade criada no Atual depois do Proposto deixava a economia maior sem aviso. Agora o app aponta e pergunta: incluir no Proposto ou manter fora.
- Excluir decisão, fase ou subprocesso usa o nome certo na confirmação e mostra "Desfazer". A tecla Delete também.
- "Enquadrar fluxo" mostra o desenho inteiro fora da paleta e do card de custo, também com a navegação aberta.
- Celular: aviso de backup mais curto, "Preencher em lote" e botões do rodapé sem corte, e nome do fluxo visível também com Proposto.
- Nomes longos não estouram mais o diálogo de confirmação; nomes novos têm limite de 120 caracteres (os já salvos continuam inteiros).

### Novo
- Botões Desfazer e Refazer no desenho (Desfazer também no celular, que não tem teclado).
- Relatório: quadro "Antes de entregar ao cliente" com o que falta, e confirmação antes de imprimir com pendências. A capa marca o valor como "(parcial)" quando há custo incompleto e diz "Sem dados de custo" em vez de R$ 0,00.
- Relatório: fluxos largos ganham faixas ampliadas depois da visão geral, para o texto ser legível no papel. A tabela de custos cabe na página.
- "Exportar agora" direto no aviso de backup.

### Acessibilidade
- A legenda completa saiu do tooltip de cada card (o leitor de tela a repetia em todos). Continua no botão Legenda.
- Campos numéricos com erro usam `aria-invalid` e mensagem anunciada.

### Projeto
- Dependabot, `.editorconfig` e `.gitattributes`; CI valida também o build estático e instala o poppler usado nos testes de PDF.
- TypeScript recusa variáveis e parâmetros sem uso; lint sem avisos; código sem uso removido.

Fórmulas financeiras (`src/lib/custos.ts`) inalteradas.

## [0.8.0] - 2026-12-22

**Correções e auditoria independente**

- Modelos e textos deixam de citar entidades externas de mercado.

### Auditoria independente — pendências finais

- "+" cria a atividade com tempo e frequência em branco, igual ao esqueleto de fluxo novo (N12).
- Texto miúdo do card completo compensa o zoom (~11 px na tela a 1440 px); a 1366 px o canvas já abre no resumo legível.
- Páginas dos desenhos do fluxo no relatório saem em A4 paisagem (texto ~40% maior no papel).
- Seletor de cargo do painel quebra de linha em vez de ser cortado no celular (N9).

### Auditoria independente — lote D

- Tokens no tema: cores semânticas de economia/aumento, tamanhos `micro`/`cartao`/`destaque` e raios (md/lg/xl/full), sem valores soltos (teste `aud-tokens`).
- Classe única `numero-heroi` nos totais dos painéis; Visão do cliente ganha o valor anual da economia e perde a repetição do total.
- Contraste: separador do cabeçalho, nota da tabela e atribuição do React Flow (continua visível, 11 px).
- "N pontos a revisar" em cinza para pendências comuns; o aviso âmbar fica só para erro grave (N18).

### Auditoria independente — lotes B e C

- Legenda e dica de navegação empilhadas no canto inferior esquerdo (não cobrem mais uma à outra nem o minimapa); no celular a dica some (N3).
- Abertura do fluxo dá folga à paleta só quando o desenho começa sob ela (N4); no celular o card selecionado sobe para a parte livre acima da folha (N5).
- Barra do fluxo e card do fluxo na lateral sem truncar nomes (N6, N14); Enter no card abre o painel e a ligação focada ganha contorno visível (N7).
- Sinais ↓/↑ e precisão únicos no relatório e no painel do fluxo; nota explica "economia em pessoas" maior que a total (N8); Sistemas sem valor repetido (N9).
- Rótulo "Cargo" no lugar de "Passagem" (N10); "Só com diferença" no lugar de "Só com gap" (N11); tabela sem quebra em horas, busca sem corte e caixas de seleção maiores (N13).
- Boas-vindas sem o botão duplicado "Usar um modelo" e com exemplo como ação secundária (N15); Criar proposto em azul (N16); "Excluir proposto" discreto até o hover (N17).


### Segurança
- Compartilhamento por link/`.obp` limita a descompressão a 20 MB e recusa códigos maiores que o limite (proteção contra "zip bomb").
- Dependências: Next 15.5.29 e PostCSS 8.5.33 (auditoria de produção sem vulnerabilidades).
- **Compartilhamento sem valores em R$ (padrão):** R$/h, mensalidades e custos de recursos são removidos dos dados exportados, não só ocultados. Visão compartilhada em horas; o modo completo continua disponível por escolha. Um arquivo adulterado é saneado na leitura.

### UX/UI — UX-30 enxuto ("Criar proposto" com custo do Atual e sugestões) — aprovado pelo responsável
- "Criar proposto" (barra, menu do celular, card consolidado) agora abre um diálogo: as 5 atividades mais caras do Atual (valor e %) e, opcionalmente, as Sugestões de automação já existentes, para aplicar na criação. Mostra a estimativa de economia (só pessoas, rascunho) antes de gravar.
- Nada é gravado até confirmar; Cancelar/Esc não alteram nada; o Atual nunca muda. Sem sugestão marcada, o resultado é exatamente o `criarProposto` de antes. Duas sugestões da mesma atividade não valem juntas. Mesmo motor e mesmas regras de Sugestões: nenhuma fórmula nova.
- Testes: `tests/ux30-criar-guiado.test.ts`, `e2e/ux30-criar-proposto.spec.ts`; 2 e2e antigos agora confirmam no diálogo.

### UX/UI — UX-28 (botão "+" no card selecionado) — aprovado pelo responsável
- O card de atividade selecionado ganha um "+" no canto inferior direito: um clique cria a próxima Atividade já ligada (à direita, na mesma fase; cai no primeiro lugar livre se estiver ocupado; a fase alarga se estiver cheia). Um único passo de desfazer (Ctrl+Z remove atividade e ligação).
- Só aparece com o card selecionado e fora da edição rápida; só parte de Atividade (decisão/fim ficam como estão). Fica no canto, não no meio do lado direito, para não cobrir o rótulo das ligações existentes.
- A atividade nova nasce com os valores padrão de sempre (30 min, 10×/mês, 1º cargo); só ela soma ao custo. Testes: `tests/ux28-proxima.test.ts`, `e2e/ux28-proxima.spec.ts`.

### UX/UI — UX-29 (busca e comandos, Ctrl/Cmd + K) — aprovado pelo responsável
- Nova paleta: Ctrl/Cmd + K (a barra de status mostra a dica; no celular há "Buscar" no menu ⋯) abre uma busca única. "Ir para atividade" seleciona o card e centraliza o desenho (também a partir da tabela e do comparativo); "Ações" abre tabela, desenho, cenário Atual/Proposto e Atual × Proposto.
- Busca por nome (sem acento/caixa) e também por cargo. Só navega: não grava, exclui, envia nem publica; "Criar proposto" ficou de fora de propósito.
- Acessibilidade: diálogo nomeado, foco preso e devolvido ao ponto de origem (hook `useFocoNoModal`), setas/Enter/Esc; não abre por cima de outro diálogo.
- Testes: `tests/ux29-busca.test.ts`, `e2e/ux29-paleta.spec.ts`. Fórmulas e dados inalterados.

### UX/UI — Etapa 4, lote 2 (retorno do investimento / payback) — aprovado pelo responsável
- Campo opcional "Investimento para implantar o Proposto" por fluxo (só na tela do Comparativo) e bloco "Retorno do investimento": investimento ÷ economia total por mês, em meses (arredondado para cima). Sem investimento informado nada é exibido; sem economia o texto explica em vez de dar prazo. A nota deixa claro que não considera prazo de implantação, desconto nem inflação.
- Aditivo: nenhum total do motor muda (teste de regressão compara `resumoCenario` e `compararCenarios` com e sem o campo). Campo validado no backup (ida e volta), descartado quando inválido ou sem Proposto, removido ao excluir o Proposto e **nunca** incluído no pacote "sem custos" (nem em arquivo adulterado).
- Testes: `tests/etapa4-retorno.test.ts` e `e2e/e4-retorno.spec.ts`.

### UX/UI — Etapa 4, lote 1 (consistência financeira na apresentação)
- Visão do cliente mostrava o mesmo custo atual como "R$ 15.980,00" no card e "R$ 16 mil" no número grande e na tabela (a diferença exata, R$ 8.980,00, não fechava com 16 mil − 7 mil). Painéis passam a mostrar o valor completo; o abreviado fica só no canvas e na lista lateral (agora com o valor exato no tooltip).
- `formatarBRL` nunca mostra "−R$ 0,00" (−0 ou ruído abaixo de meio centavo).
- Teste `tests/etapa4-financeiro.test.ts` impede o valor abreviado fora do canvas. Nenhuma fórmula financeira foi alterada: os totais do motor são os mesmos.

### UX/UI — Etapa 3, lote 3 (tabelas e sombras)
- 58 cabeçalhos de coluna com `scope="col"`; cabeçalhos vazios ganham rótulo só para leitor de tela.
- As 11 tabelas ganham nome acessível (`aria-label`); alinhamento numérico conferido no navegador (sem desalinhamento).
- Sombras na escala sm / lg / 2xl (modais e painéis 2xl; menus e popovers lg); guia atualizado.
- Testes novos em `tests/ds-tokens.test.ts`. Nenhuma fórmula financeira foi tocada.

### UX/UI — Etapa 3, lote 2 (estados de foco e modais)
- Modais de Rascunho e Modelos prendem o Tab/Shift+Tab, levam o foco para dentro ao abrir e o devolvem ao botão que abriu (antes, 42 de 45 Tabs saíam do modal e o foco ia para o corpo da página). Hook único: `useFocoNoModal`.
- Anel de foco definido uma só vez em `src/lib/foco.ts` (antes repetido em 12 arquivos).
- Testes: `e2e/ds2-modal.spec.ts` e 2 casos novos em `tests/ds-tokens.test.ts`. Nenhuma fórmula financeira foi tocada.

### UX/UI — Etapa 3, lote 1 (Design System)
- Guia curto em `docs/design-system.md` (tipografia, cor, forma, estados, regra financeira).
- Token `text-micro` (11 px) no lugar de 76 valores soltos; escala em `tailwind.config.js`.
- Interface usa a família `gray`; `slate` fica só nos relatórios impressos.
- 19 textos corrigidos para contraste ≥ 4,5:1 (cinza-500/vermelho-600 sobre cinza-100/azul-50/vermelho-50).
- Teste `ds-tokens` impede regressão. Nenhuma fórmula financeira foi tocada.

### UX/UI — Fase 11 (P1/P2 restantes)
- **UX-22** O menu "⋯" do cenário (uma única ação) foi eliminado. "Excluir proposto" fica na barra de status, ao lado do estado do Proposto, com confirmação e Ctrl+Z. Controles persistentes da barra superior: 9 → 8.
- **UX-21** Cadastro Gente: o custo/hora aparece uma vez só, num campo com "R$" e "/h" dentro (antes: o valor repetido acima do campo). O nome do cargo ganha tooltip com o texto inteiro.
- **UX-24** Recurso novo começa em "R$ por hora"; "Avançado: mensal ÷ horas" continua disponível. Só muda o ponto de partida da tela: o `novoRecurso` do modelo e as fórmulas ficam como estavam.
- **UX-23** Diagnóstico do card consolidado: três achados (mais cara, mais demorada, fase mais demorada) com valor e atalho que seleciona e centraliza o elemento; o restante (tempo total, passagens, decisões, por cargo/sistema) fica em "Mais detalhes". `diagnosticoCenario` passou a devolver o `id` da atividade (campo novo, cálculo igual).
- **UX-26** No celular o fluxo abre inteiro na largura da tela (zoom mínimo de abertura 0,28 em vez de 0,5; o desktop não muda).
- **UX-15** Textos de 9–10 px passaram a 11 px (iniciais do cargo e do sistema, "custo direto" sem caixa alta, selos, rótulos do card consolidado, texto do desenho exportado). A atribuição "React Flow" é da biblioteca e foi mantida.
- **Reauditoria (11b)** Rótulo "Passagem" nas conexões de 10 → 11 px; tempo e "/mês" do card em cinza-600 (contraste 4,41 → ≥ 4,5:1).
- **UX-17** A paleta vem antes do desenho na ordem do Tab (topo → paleta → desenho → painel) e o card em foco por teclado tem anel azul. Os conectores já tinham realce de foco.

### UX/UI — Fase 10 (itens estruturais aprovados)
- **UX-10 + UX-20** Barra de status única (24 px) sobre a borda inferior do desenho: cenário e estado do Proposto à esquerda (o seletor de estado saiu do cabeçalho), pendências como indicador à direita (abre a lista; cada item leva ao elemento). O selo do topo e o painel flutuante de problemas deixaram de existir. Painéis de baixo sobem 32 px.
- **UX-11** Paleta com ícone e nome (a partir de 1280 px), recolhível para só ícones; a escolha fica lembrada. No celular continua só ícones.
- **UX-12** Consolidado: resultado em destaque (↓ verde / ↑ vermelho) e linha de valor por ano no detalhe (diferença mensal × 12).
- **UX-14** Visão do cliente em quatro respostas: custo atual, custo proposto, economia e maiores oportunidades. Oportunidades são o efeito de cada atividade isolada e não são somadas. Tabela com coluna "Diferença/mês" no padrão ↓/↑. Nenhuma fórmula financeira alterada (`comparativoCliente` só reutiliza `compararCenarios`).

### UX/UI — P1 lote 2 (leitura financeira e linguagem)
- **UX-13** Regra única de sinal e cor em todo o app: ↓ verde = o proposto custa menos (economia); ↑ vermelho = custa mais (aumento). Sem prefixo "−"/"+"; o rótulo acompanha o sentido (nunca "Economia" com valor negativo). Só apresentação: nenhuma fórmula financeira foi alterada.
- **UX-16** Textos pequenos e contadores em cinza-500 (contraste ≥ 4,5:1) no lugar de cinza-400.
- **UX-18** O exemplo abre completo (Início → … → Fim), sem "problemas no fluxo" na primeira impressão, ainda em cards completos a 1366 px.
- **UX-25** Linguagem: Handoff → Passagem entre cargos; Gap → Diferença; Lead time → Tempo total.
- **UX-27** "Início"/"Fim" não quebram mais dentro do círculo.
- **UX-19** Não reproduz mais a 768 px (barra sem rolagem); nenhuma mudança necessária.

### UX/UI — P0 da auditoria de 21/11/2026 (nota 6,3 → reauditoria só após P1)
- **UX-01** Elemento novo (paleta, atalho ou soltar) que caia sob a paleta, a legenda, o minimapa ou fora da tela faz o desenho andar o mínimo para ele aparecer (`areaSegura.ts`). Antes: 53–76 % do card coberto.
- **UX-02** O selo "Rascunho · estimativa" saiu do canto superior esquerdo (onde cobria o botão Atividade) para o centro do topo.
- **UX-03** Pontos de conexão de 6×6 px para 10×10 (≈12 ao passar o mouse) com área de captura de 24 px; 14 px e 28 px em telas de toque.
- **UX-04** Cliente sem fluxo abre no centro três portas: Desenhar do zero, Colar texto, Usar um modelo (em vez da Visão do cliente vazia).
- **UX-05** Cliente, fluxo, cenário e visão são lembrados ao recarregar (`opsbp:sessao:v1`, só ids, fora dos dados e do backup). Se o cliente/fluxo foi excluído, volta ao padrão.
- **UX-06** Fluxo criado pelo usuário nasce com Início → Atividade 1 → Fim ligados. A atividade começa com tempo e frequência em branco: nenhum custo inventado; fórmulas e `resumoCenario` intocados. Importação, modelos e subprocessos seguem vazios.
- Testes: +7 unitários (428), +6 e2e (`e2e/f7-p0.spec.ts`); dois e2e antigos atualizados por mudança intencional de comportamento.

### UX/UI — P1, lote 1 (UX-07, UX-08, UX-09)
- **UX-07** Clicar numa atividade não é mais "alteração": o clique soltava o nó com um movimento vazio que entrava no Desfazer e disparava o aviso de backup. Arrastar de verdade, mover por teclado e editar continuam avisando e desfazendo.
- **UX-08** O seletor de estado do Proposto (Rascunho / Em validação / Aprovado) só aparece com o Proposto aberto e com largura que mostra o texto inteiro (antes: 40 px, cortado em "Ra", também no Atual).
- **UX-09** Selo do cargo ignora prefixos entre colchetes: "[TESTE] Recepcionista" → "R" (antes "[R").
- Testes: 430 unitários (+2), 89 e2e (+5 em `e2e/f8-p1.spec.ts`; dois e2e de contagem de controles ajustados: 9 controles no Atual).

### Licença
- Licença do repositório público: MIT (ver `LICENSE`).

### Edição e entrega
- **Modelos de relatório** (impressão/PDF): Estratégico (diretoria: economia, horas, oportunidades e riscos; sem desenho nem R$/h por cargo), Tático (completo, padrão), Operacional (só horas, sem R$) e Personalizado (marque as seções). "Pontos de atenção" aparece sempre que o custo está incompleto; seções do Proposto só existem se houver Proposto. A escolha fica lembrada por fluxo. Link/.obp por modelo vêm numa próxima etapa.
- Compartilhar: os dois modos agora se chamam como os modelos (Operacional = sem R$, padrão; Tático = completo). O modelo Estratégico por link exige um pacote só com números agregados (sem dados brutos) e ficou para uma etapa própria.
- Refatoração sem mudança de comportamento: atalhos de edição (`useAtalhosEdicao`) e painel "Checar fluxo" (`PainelProblemas`) saíram do `WorkflowCanvas`.
- **Copiar, colar e duplicar** atividades no desenho: Ctrl/Cmd + C, V e D. Colar e duplicar são um único passo de desfazer; as ligações entre os itens copiados vêm junto; a cópia não herda sugestão aplicada; ao colar em outro cliente, cargo, sistemas e recursos são desvinculados (ids são locais ao cliente).
- **Checar fluxo**: o painel de avisos do canvas agora lista problemas de estrutura (ligação para si mesma ou repetida, elemento fora do caminho Início→Fim, subprocesso sem fluxo, atividade sem nome, tempo ou frequência) e cada item leva ao elemento no desenho.
- **Baixar SVG e PNG** do desenho do fluxo (relatório e visão compartilhada); na visão sem R$, a imagem também não tem valores.

### Desempenho
- Canvas renderiza só os elementos visíveis; miniatura limitada a 800 nós; avisos em O(n) em vez de O(n²).
- Medido com Node 24: 1.000 nós de 5 para 39 fps e abertura de 3,3 s para 2,3 s; 5.000 nós de 1 para 22 fps e abertura de 17,7 s para 7,4 s.

### Correções
- Rascunho por texto não corta mais o texto colado em silêncio: aviso e bloqueio acima de 10.000 caracteres.
- Comparativo cabe em telas de 390 px.
- Fonte Inter embutida (sem rede); ARIA válido no menu do celular; contraste e `<dl>` válido no card da atividade; lint sem avisos.

### Documentação e projeto
- Estrutura de repositório: CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, CI, CodeQL, Dependabot e templates de issue/PR.
- Documentos de arquitetura, fórmulas financeiras e formatos de arquivo; definição de licença.

Regras de cálculo preservadas (`resumoCenario` inalterado; regressão coberta em `tests/p2-sem-custos.test.ts`).

### Base da versão 0.8.0

- Visão do cliente com consolidação mensal, completude e fluxos compartilhando sistemas e equipamentos.
- Proposto com estados Rascunho, Em validação e Aprovado.
- Canvas com fases, raias, responsáveis, handoffs, subprocessos e tabela de edição em lote.
- Rascunho por texto com cargos pendentes, decisões aninhadas e revisão antes de aplicar.
- Compartilhamento de fluxo por `.obp`/link, relatório com marca configurável e modelos reutilizáveis.
- Salvamento pendente ao fechar a aba, desfazer por gesto e correções de interação no celular.
- Recuperação de clientes íntegros com quarentena e download bruto; lembrete de backup e aviso de persistência.
- Marca neutra por padrão; predefinição do consultor opcional; dados locais de cliente ignorados.
- Backups com versão do app e aviso para arquivos de versão mais nova.
- Node >=24, lint e comando de verificação documentados.

Base: `git log v0.7.0..HEAD`, complementado pelas mudanças aud-03/10/11 ainda sem commit. Nenhuma tag criada nesta entrega. Regras de cálculo preservadas.
