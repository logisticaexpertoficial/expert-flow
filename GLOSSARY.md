# Expert Flow

Ferramenta para desenhar os processos de operação de um cliente, atribuir custo a cada passo e comparar a situação atual com a proposta de melhoria.

## Vocabulário

**Cliente**:
A empresa cujas operações estão sendo mapeadas. Dona do cadastro de Cargos, Sistemas e Equipamentos.
_Evitar_: Conta, empresa

**Processo**:
O conceito de negócio (ex.: recebimento de carga), antes de ser desenhado.
_Evitar_: usar para o desenho em si

**Fluxo**:
O desenho de um Processo de um Cliente, formado por Atividades, Decisões, Início e Fim.
_Evitar_: Processo, diagrama, mapa

**Cenário**:
Uma versão de um Fluxo: **Atual** (como é hoje) ou **Proposto** (como deve ficar).
_Evitar_: Versão, variante

**Atividade**:
Um passo do Fluxo, executado por um Cargo, com tempo e frequência.
_Evitar_: Etapa, tarefa, caixa

**Decisão**:
Ponto do Fluxo que se divide em ramos Sim e Não conforme uma pergunta.
_Evitar_: Condição, bifurcação

**Fase**:
Faixa do desenho que agrupa Atividades de uma mesma área ou momento do Processo. "Raia (swimlane)" é o termo técnico, mantido apenas na dica ⓘ do campo Fase e no código (`raia`).
_Evitar_: Raia, swimlane, etapa

**Modelo**:
Fluxo pronto para servir de ponto de partida: os que vêm com a ferramenta, com valores de exemplo, ou os que você salvou. Usar um Modelo sempre cria uma cópia.
_Evitar_: Template, exemplo

## Cadastro do cliente

**Cargo**:
Papel que executa Atividades, com custo por hora.
_Evitar_: Pessoa, função, responsável

**Envolvido**:
Cargo que participa de uma Atividade sem ser o responsável. Na regra atual não soma custo; só o responsável define o R$/h.
_Evitar_: Participante, apoio

**Sistema**:
Software usado nas Atividades, com mensalidade cobrada uma vez por fluxo na tela do fluxo e uma vez por cliente na Visão do cliente, sem rateio entre atividades.
_Evitar_: Ferramenta, aplicativo

**Equipamento**:
Item físico usado nas Atividades (empilhadeira, doca, impressora), com custo por hora ou mensal. Conta uma vez por fluxo.
_Evitar_: Recurso, máquina, ativo

**Pendente**:
Cargo ou Sistema criado a partir do texto de um Rascunho, ainda sem custo informado. Não soma custo até ser preenchido.
_Evitar_: Provisório, incompleto

## Rascunho

**Rascunho a partir de texto**:
Fluxo gerado de uma descrição em texto do Processo, para ser revisado e completado.
_Evitar_: Importação, geração por IA

## Entrega e dados

**Relatório**:
Documento para o Cliente com o desenho, os custos e o comparativo Atual × Proposto de um Fluxo, pronto para imprimir ou salvar em PDF.
_Evitar_: Report, apresentação

**Compartilhamento**:
Cópia somente leitura de um Fluxo, enviada por link ou arquivo `.obp`. Quem recebe vê, mas não edita, e nada é salvo no navegador dessa pessoa.
_Evitar_: Publicação, exportação

**Backup**:
Arquivo JSON com os dados salvos no navegador, de um Cliente ou de todos, para guardar ou restaurar em outro lugar.
_Evitar_: Compartilhamento, cópia de segurança

**Landing**:
A página inicial em `/`, que apresenta a ferramenta e leva ao editor em `/app`. Termo só de documentação e código; na interface, use "página inicial".
_Evitar_: Home, site
