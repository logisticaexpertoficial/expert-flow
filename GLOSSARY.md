# Expert Flow

Ferramenta para desenhar os processos de operação de um cliente, atribuir custo a cada passo e comparar a situação atual com a proposta de melhoria.

## Language

**Cliente**:
A empresa cujas operações estão sendo mapeadas. Dona do cadastro de Cargos, Sistemas e Recursos.
_Avoid_: Conta, empresa

**Processo**:
O conceito de negócio (ex.: recebimento de carga), antes de ser desenhado.
_Avoid_: usar para o desenho em si

**Fluxo**:
O desenho de um Processo de um Cliente, formado por Atividades, Decisões, Início e Fim.
_Avoid_: Processo, diagrama, mapa

**Cenário**:
Uma versão de um Fluxo: **Atual** (As-Is) ou **Proposto** (To-Be).
_Avoid_: Versão, variante

**Atividade**:
Um passo do Fluxo, executado por um Cargo, com tempo e frequência.
_Avoid_: Etapa, tarefa, caixa

**Decisão**:
Ponto do Fluxo que se divide em ramos Sim e Não conforme uma pergunta.
_Avoid_: Condição, bifurcação

## Cadastro do cliente

**Cargo**:
Papel que executa Atividades, com custo por hora.
_Avoid_: Pessoa, função, responsável

**Envolvido**:
Cargo que participa de uma Atividade sem ser o responsável. Na regra atual não soma custo; só o responsável define o R$/h.
_Avoid_: Participante, apoio

**Sistema**:
Software usado nas Atividades, com mensalidade cobrada uma vez por fluxo na tela do fluxo e uma vez por cliente na Visão do cliente, sem rateio entre atividades.
_Avoid_: Ferramenta, aplicativo

**Pendente**:
Cargo ou Sistema criado a partir do texto de um Rascunho, ainda sem custo informado. Não soma custo até ser preenchido.
_Avoid_: Provisório, incompleto

## Rascunho

**Rascunho a partir de texto**:
Fluxo gerado de uma descrição em texto do Processo, para ser revisado e completado.
_Avoid_: Importação, geração por IA
