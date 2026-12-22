// Modelo de dados da v0.3. Tudo fica no navegador (IndexedDB).
// Os formatos de nó e aresta são compatíveis com o React Flow.

export const VERSAO_DADOS = 3;

/** Cargo do cadastro "Gente" (até a v0.5.4 a aba se chamava "Times"; o campo continua "cargos"). */
export type Cargo = {
  exemplo?: true;
  id: string;
  nome: string;
  custoHora: number;
  /** Opcional (v0.5.5): quantas pessoas ocupam o cargo (headcount). */
  pessoas?: number | null;
  /** Criado a partir de texto, ainda sem R$/h informado (custoHora 0 até o preenchimento). */
  pendente?: boolean;
};

/**
 * Categoria de um recurso físico (equipamento/ativo da operação).
 * v0.5.9: deixou de ser enum fechado — é o id estável de um item do catálogo de tipos do cliente
 * (`Cliente.tiposRecurso`). Os ids sugeridos ("empilhadeira", "doca", …, "outro") continuam válidos.
 */
export type TipoRecurso = string;

/** v0.5.9: item do catálogo de tipos de recurso do cliente. O id nunca muda; o nome é editável. */
export type TipoRecursoItem = { id: string; nome: string };

/** Como o custo/hora do recurso é obtido: informado direto ou derivado do custo mensal. */
export type ModoCustoRecurso = "hora" | "mensal";

/**
 * Recurso físico do cliente (v0.5.5): empilhadeira, esteira, doca, coletor, impressora…
 * Software fica em Sistemas; aqui é o chão da operação.
 *
 * v0.5.6 — dimensionamento e custo operacional:
 *   custo estimado (R$/mês) = quantidade × horas previstas (por unidade) × custo/hora.
 * Duas horas diferentes, que NUNCA se misturam:
 *   - horasPrevistas: uso estimado no período da análise (mês) → entra na fórmula do custo estimado;
 *   - horasReferencia: horas/mês que o custo mensal remunera → só converte R$/mês em R$/h.
 * O custo estimado conta 1× no total de cada fluxo que usa o recurso (como a mensalidade de um sistema).
 */
export type Recurso = {
  exemplo?: true;
  id: string;
  nome: string;
  tipo: TipoRecurso;
  /**
   * v0.5.8: tipo escrito pelo usuário quando `tipo` = "outro" (ex.: "Reach truck"). Opcional e aditivo:
   * dados antigos não têm o campo. Só é exibido com tipo "outro"; trocar para um tipo sugerido não apaga o texto.
   */
  tipoPersonalizado?: string;
  quantidade: number;
  /** v0.5.6: horas de uso previstas por unidade no mês da análise; null = não informado. */
  horasPrevistas: number | null;
  /** v0.5.6: "hora" = custoHora informado; "mensal" = custoMensal ÷ horasReferencia. */
  modoCusto: ModoCustoRecurso;
  /** v0.5.6: R$ por hora por unidade (modo "hora"). */
  custoHora: number | null;
  /** R$ por mês por unidade (locação, depreciação, manutenção). Base do modo "mensal". */
  custoMensal: number | null;
  /** v0.5.6: horas/mês cobertas pelo custo mensal (denominador do R$/h). Não é uso previsto. */
  horasReferencia: number | null;
  notas: string;
};

/** Sistema usado pelo cliente (na v0.2 se chamava "ferramenta"). */
export type Sistema = {
  exemplo?: true;
  id: string;
  nome: string;
  /** Logo redimensionado no navegador, guardado como data URL (ou null). */
  logo: string | null;
  /** Assinatura/licença: conta uma vez por fluxo (1× por sistema, inclusive com subprocessos). */
  custoMensal: number;
  /** Opcional: R$ por execução da atividade (multiplica pela frequência mensal). */
  custoPorUso: number | null;
};

/** Como a atividade é executada. */
export type ModoExecucao = "manual" | "sistema" | "hibrida" | "automatica";

export type TipoAtividade = "manual" | "sistema" | "automatica" | "envio" | "recebimento" | "decisao";

/**
 * Tipo do nó no React Flow. "etapa" é a Atividade (nome mantido desde a v0.1 para
 * não precisar migrar os nós existentes).
 */
export type TipoNo = "etapa" | "inicio" | "fim" | "decisao" | "subprocesso" | "raia";

export type TipoRaia = "area" | "cargo" | "sistema";

export type EtapaData = {
  exemplo?: true;
  label: string;
  tempoMinutos: number;
  frequenciaMensal: number;
  /** Cargo que executa a etapa; o custo/hora é herdado dele. */
  cargoId: string | null;
  /**
   * v0.5.10: outros cargos que também participam da atividade (além do responsável `cargoId`).
   * Só informativo — o custo da atividade continua vindo do responsável. Opcional e aditivo.
   */
  envolvidosIds?: string[];
  /** Quando preenchido, sobrescreve o custo/hora do cargo. */
  custoHoraManual: number | null;
  sistemaIds: string[];
  /** Opcional (v0.5.5): recursos físicos usados na atividade. */
  recursoIds?: string[];
  modo: ModoExecucao;
  /** Classificação BPMN informativa. Quando ausente, o tipo é sugerido na exibição. */
  tipoAtividade?: TipoAtividade;
  /** Subprocesso: id de outro fluxo do mesmo cliente. */
  fluxoRefId?: string | null;
  /** Raia: o que ela agrupa e a qual cargo/sistema se refere. */
  raiaTipo?: TipoRaia;
  raiaRefId?: string | null;
  /** Sugestão de automação aceita neste nó (Proposto): guarda o "antes" para desfazer, inclusive após recarregar. */
  sugestaoAplicada?: SugestaoAplicada | null;
  /**
   * Criada no Atual quando o Proposto já existia e ainda sem decisão do consultor (incluir ou não no Proposto).
   * Só avisa: enquanto existir, o app pergunta antes de tratar a ausência no Proposto como economia.
   */
  aposProposto?: true;
};

export type SugestaoAplicada = {
  id: string;
  titulo: string;
  antes: { tempoMinutos: number; modo: ModoExecucao };
  depois?: { tempoMinutos?: number; modo?: ModoExecucao };
};

export type EtapaNode = {
  id: string;
  type?: string;
  position: { x: number; y: number };
  data: EtapaData;
  [extra: string]: unknown;
};

export type TipoAresta = "normal" | "retorno";

export type Aresta = {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  /** Rótulo do conector (ex.: "Sim"/"Não" na saída de uma decisão) e tipo. */
  data?: { rotulo?: string; tipo?: TipoAresta };
  [extra: string]: unknown;
};

export type Cenario = {
  nodes: EtapaNode[];
  edges: Aresta[];
};

export type NomeCenario = "atual" | "proposto";

export type EstadoProposto = "rascunho" | "em_validacao" | "aprovado";

export type Fluxo = {
  exemplo?: true;
  id: string;
  nome: string;
  atual: Cenario;
  proposto: Cenario | null;
  /** Só faz sentido com proposto ≠ null; ausente = tratado como rascunho na exibição. */
  estadoProposto?: EstadoProposto;
  /** Investimento único (R$) para implantar o Proposto. Opcional: ausente = não informado. Só alimenta o retorno (payback); nunca entra nos totais. */
  investimentoUnico?: number;
  /** Premissas/observações livres que aparecem no relatório. */
  premissas: string;
  criadoEm: string;
  atualizadoEm: string;
};

export type Cliente = {
  exemplo?: true;
  origemModelo?: string;
  id: string;
  nome: string;
  /** Cadastro "Gente" (cargos). */
  cargos: Cargo[];
  sistemas: Sistema[];
  /** Cadastro "Recursos" (v0.5.5). Dados antigos sem o campo entram com lista vazia. */
  recursos: Recurso[];
  /**
   * v0.5.9: catálogo de tipos de recurso do cliente (adicionar / renomear / excluir). Opcional e aditivo:
   * sem o campo, valem os tipos sugeridos (`TIPOS_RECURSO_PADRAO`). É gravado na primeira personalização.
   */
  tiposRecurso?: TipoRecursoItem[];
  fluxos: Fluxo[];
  criadoEm: string;
  atualizadoEm: string;
};

export type DadosApp = {
  versao: typeof VERSAO_DADOS;
  clientes: Cliente[];
};
