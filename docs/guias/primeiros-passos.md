# Primeiros passos

Um roteiro do zero até a comparação de custos. Os nomes em **negrito** são os da tela.

[Voltar ao README](../../README.md) · Antes: [Visão geral](visao-geral.md) · Depois: [Backup e dados](backup-e-dados.md)

## 1. Abrir um modelo

Na primeira visita direta a `/app`, o editor já traz um cliente de exemplo.

1. Na página inicial, clique em **Explorar exemplo pronto** ou escolha um cartão em **Escolha um modelo pronto para testar** (**Abrir modelo**).
2. Dentro do editor, abra a navegação (botão de menu no canto superior esquerdo, atalho `[`) e clique em **Modelos por área**. Na aba **Prontos por área** você pode usar **Ver exemplo** (só visualização) ou **Criar em novo cliente**. Se o modelo já foi criado, o botão vira **Abrir cliente existente**.

Os valores dos modelos são de exemplo: ajuste tempos, volumes e custos ao seu caso.

## 2. Criar um cliente

1. Na navegação, clique no seletor de cliente (no topo).
2. Clique em **Novo cliente**, digite o nome e confirme.

Se ainda não houver nenhum cliente, a tela mostra o botão **Cliente em branco**.

## 3. Cadastrar Gente, Sistemas e Equipamentos

Os três cadastros abrem num painel ao lado do desenho, pela navegação ou pelos ícones da barra superior. `Esc` fecha.

### Gente (cargos)

1. Abra **Gente** e clique em **Adicionar cargo**.
2. Preencha **Nome** e **Custo/hora**. **Pessoas** é opcional e não altera o custo.
3. Se preferir, abra **Calcular a partir do salário**, informe **Salário mensal (R$)**, **Encargos e benefícios (%)** e **Horas/mês**, e clique em **Aplicar**.

### Sistemas

1. Abra **Sistemas** e clique em **Adicionar sistema**.
2. Preencha **Nome**, **Mensalidade** e, se houver, **Custo por uso**. **Enviar logo** é opcional.

### Equipamentos

1. Abra **Equipamentos** e clique em **Adicionar equipamento**.
2. Preencha o nome, o tipo, a **Quantidade**, as **Horas previstas** e o **Custo por hora**.

A mensalidade de um sistema e o custo de um equipamento contam uma vez no fluxo, não em cada atividade.

## 4. Desenhar no canvas

1. Na navegação, em **Fluxos**, clique no **+** (**Novo fluxo**) e dê um nome. O fluxo nasce com Início, uma atividade e Fim.
2. Use a paleta à esquerda: **Atividade**, **Início**, **Fim**, **Decisão**, **Subprocesso** e **Desenhar fase**. Clique ou arraste para o desenho.
3. Para ligar dois elementos, clique em **Conectar** (tecla `C`), depois na origem e no destino.
4. Selecione uma atividade e, no painel:
   - preencha o nome, **Tempo (min)** e **Vezes / mês**;
   - escolha **Responsável**, **Equipamentos** e **Sistemas**;
   - escolha o modo: **Manual**, **Híbrida**, **Assistida pelo sistema** ou **Automática**.
5. Se preferir começar de um texto, use **Rascunho** na paleta: cole os passos, confira a prévia e clique em **Gerar rascunho**.

Use **Desfazer** (`Ctrl+Z`), **Refazer** e **Enquadrar fluxo** nos controles do desenho. `Ctrl+K` busca uma atividade ou um comando. O botão **Tabela** mostra as atividades em linhas.

No celular, o fluxo abre como **Lista**; toque em **Mapa** para ver o desenho. Os cadastros ficam no botão **Mais ações** (`⋯`).

## 5. Criar o cenário Proposto

1. Clique em **Criar proposto** (no celular, em **Mais ações**).
2. A janela mostra onde o Atual gasta mais e, quando houver, sugestões que você pode marcar para já aplicar.
3. Confirme em **Criar proposto**.
4. Edite o Proposto como quiser. Os botões **Atual** e **Proposto** alternam entre os dois.

## 6. Comparar custos e retorno

1. Clique em **Atual × Proposto** (no celular, **Comparar**).
2. Veja a economia ou o aumento total, as horas e a tabela **Diferença por atividade**.
3. Se quiser o prazo de retorno, preencha **Investimento para implantar o Proposto (opcional)**. O retorno é o investimento dividido pela economia mensal; não considera prazo de implantação, desconto nem inflação.

Seta para baixo em verde significa que o custo cai; seta para cima em vermelho, que sobe.

Depois, entregue o resultado: veja [Relatório e compartilhamento](relatorio-e-compartilhamento.md).
