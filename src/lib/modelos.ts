import { removerSelosExemplo } from "./migracao.ts";
import { compararCenarios } from "./comparativo.ts";
import { resumoCenario } from "./custos.ts";
import { agoraISO, novoId } from "./id.ts";
import {
  BASE,
  C,
  CARGOS,
  criarClienteModeloArmazemReferencia,
  devolucoes,
  linha,
  montar,
  NOME_MODELO_ARMAZEM_REFERENCIA,
  PREMISSAS,
  RECURSOS,
  S,
  SISTEMAS,
  type Lig,
} from "./modeloArmazemReferencia.ts";
import {
  CARGOS_CD_EXEMPLO,
  cenariosCdExemplo,
  NOME_CLIENTE_CD_EXEMPLO,
  NOME_FLUXO_CD_EXEMPLO,
  PREMISSAS_CD_EXEMPLO,
  RECURSOS_CD_EXEMPLO,
  SISTEMAS_CD_EXEMPLO,
} from "./modeloCdExemplo.ts";
import { essencialArmazenagem, essencialExpedicao, essencialInventario, essencialPicking, essencialRecebimento } from "./modelosLogistica.ts";
import type { Cargo, Cenario, Cliente, Fluxo, Recurso, Sistema } from "./tipos.ts";

// Modelos por área (F2): pontos de partida prontos, cada um com Atual × Proposto, para criar um
// cliente novo ou adicionar o fluxo ao cliente aberto. Os modelos prontos são dados de exemplo.
// Expedição, Inventário e Devoluções reaproveitam o Atual do modelo de referência de armazém; o PCP é novo.


export type IdModelo = "recebimento" | "armazenagem" | "picking" | "inventario" | "expedicao" | "armazem" | "cd-exemplo" | "devolucoes" | "pcp";

export type Modelo = {
  id: IdModelo;
  area: string;
  /** v0.6.0: faz parte dos Essenciais de logística (80/20); `frente` é o rótulo curto do cartão. */
  essencial?: boolean;
  frente?: string;
  /** v0.7.0: referência técnica da frente — aparece só como dica no selo do cartão. */
  referencia?: string;
  /** Modelo de demonstração disponível apenas como cliente novo. */
  somenteClienteNovo?: boolean;
  nome: string;
  /** Uma linha: o que o Atual tem de problema e o que o Proposto muda. */
  descricao: string;
  criar: () => Cliente;
};

// ---------- Expedição: Proposto com scan, manifesto e TMS integrado ----------
const LIGS_EXPEDICAO: Lig[] = [
  ...linha(["ini", "x1", "x2", "d1"]),
  ["d1", "x3", "Sim", "baixo"],
  ["d1", "x4", "Não"],
  ["x3", "x4"],
  ...linha(["x4", "x5", "x6", "fim"]),
];
function expedicaoProposto(): Cenario {
  const F = 240;
  return montar(["Expedição", "Qualidade"], [
    { id: "ini", tipo: "inicio", label: "Volumes embalados", raia: 0, col: 0 },
    { id: "x1", label: "WMS agrupa volumes por rota (onda de carga)", raia: 0, col: 1, min: 5, freq: F, cargo: C.confExp, sis: [S.wms, S.tms], modo: "sistema" },
    { id: "x2", label: "Conferir volumes por leitura × manifesto", raia: 0, col: 2, min: 10, freq: F, cargo: C.confExp, sis: [S.rf, S.wms], modo: "sistema" },
    { id: "d1", tipo: "decisao", label: "Falta ou avaria de volume?", raia: 0, col: 3 },
    { id: "x3", label: "Localizar volume ou reembalar", raia: 1, col: 4, min: 30, freq: 10, cargo: C.qualidade, sis: [S.wms], modo: "hibrida" },
    { id: "x4", label: "Carregar veículo na sequência de entrega", raia: 0, col: 4, min: 35, freq: F, cargo: C.empilhadeira, modo: "manual" },
    { id: "x5", label: "Rastreio e saída enviados ao TMS automaticamente", raia: 0, col: 5, min: 1, freq: F, cargo: C.confExp, sis: [S.tms, S.wms], modo: "automatica" },
    { id: "x6", label: "Liberar caminhão (lacre e assinatura digital)", raia: 0, col: 6, min: 5, freq: F, cargo: C.supervisor, sis: [S.tms], modo: "sistema" },
    { id: "fim", tipo: "fim", label: "Caminhão liberado", raia: 0, col: 7 },
  ], LIGS_EXPEDICAO);
}

// ---------- Devoluções: Proposto com RMA no portal, coletor e regras de disposição ----------
function devolucoesProposto(): Cenario {
  const F = 240;
  return montar(["Recebimento", "Qualidade", "Estoque"], [
    { id: "ini", tipo: "inicio", label: "Devolução chega (RMA)", raia: 0, col: 0 },
    { id: "v1", label: "Entrada por leitura do RMA pré-aprovado", raia: 0, col: 1, min: 4, freq: F, cargo: C.confRec, sis: [S.erp, S.rf], modo: "sistema" },
    { id: "v2", label: "Identificação automática pela etiqueta RMA", raia: 0, col: 2, min: 2, freq: F, cargo: C.qualidade, sis: [S.erp], modo: "automatica" },
    { id: "v3", label: "Inspecionar com roteiro no coletor", raia: 1, col: 3, min: 8, freq: F, cargo: C.qualidade, sis: [S.rf], modo: "hibrida" },
    { id: "d1", tipo: "decisao", label: "Vendável?", raia: 1, col: 4 },
    { id: "v4", label: "Reestocar com tarefa dirigida pelo WMS", raia: 2, col: 5, min: 6, freq: 150, cargo: C.empilhadeira, sis: [S.wms, S.rf], modo: "sistema" },
    { id: "v5", label: "Disposição sugerida por regra (motivo × condição)", raia: 1, col: 5, min: 5, freq: 90, cargo: C.qualidade, sis: [S.wms], modo: "hibrida" },
    { id: "v6", label: "Segregar e confirmar disposição no coletor", raia: 1, col: 6, min: 5, freq: 90, cargo: C.qualidade, sis: [S.rf, S.wms], modo: "sistema" },
    { id: "v7", label: "Crédito/estorno automático no ERP", raia: 0, col: 7, min: 1, freq: F, cargo: C.qualidade, sis: [S.erp], modo: "automatica" },
    { id: "fim", tipo: "fim", label: "Devolução encerrada", raia: 0, col: 8 },
  ], [
    ...linha(["ini", "v1", "v2", "v3", "d1"]),
    ["d1", "v4", "Sim", "baixo"],
    ["d1", "v5", "Não"],
    ["v5", "v6"],
    ["v4", "v7"],
    ["v6", "v7"],
    ["v7", "fim"],
  ]);
}

// ---------- PCP: do plano à ordem de produção (fábrica média) ----------
const P = {
  planejador: "car-planejador-pcp",
  programador: "car-programador-producao",
  comprador: "car-comprador",
  lider: "car-lider-producao",
} as const;
const CARGOS_PCP: Cargo[] = [
  { id: P.planejador, nome: "Planejador de PCP", custoHora: 45 },
  { id: P.programador, nome: "Programador de produção", custoHora: 38 },
  { id: P.comprador, nome: "Comprador", custoHora: 40 },
  { id: P.lider, nome: "Líder de produção", custoHora: 35 },
];
const SP = { aps: "sis-aps", mes: "sis-mes-apontamento" } as const;
const SISTEMAS_PCP: Sistema[] = [
  { id: S.erp, nome: "ERP (MRP)", logo: null, custoMensal: 2500, custoPorUso: null },
  { id: S.planilha, nome: "Planilha de programação", logo: null, custoMensal: 0, custoPorUso: null },
  { id: SP.aps, nome: "APS (programação com capacidade finita)", logo: null, custoMensal: 3500, custoPorUso: null },
  { id: SP.mes, nome: "MES / apontamento por coletor", logo: null, custoMensal: 1500, custoPorUso: null },
];
const LIGS_PCP: Lig[] = [
  ...linha(["ini", "p1", "p2", "d1"]),
  ["d1", "p3", "Sim", "baixo"],
  ["d1", "p4", "Não"],
  ["p3", "p4"],
  ...linha(["p4", "p5", "p6", "d2"]),
  ["d2", "p7", "Sim", "baixo"],
  ["d2", "fim", "Não"],
  ["p7", "p5", "", null, true],
];
function pcp(): { atual: Cenario; proposto: Cenario } {
  const OP = 1200; // 60 ordens de produção/dia × 20 dias úteis
  const raias = ["PCP", "Compras e exceções", "Produção"];
  const atual = montar(raias, [
    { id: "ini", tipo: "inicio", label: "Demanda e carteira do mês", raia: 0, col: 0 },
    { id: "p1", label: "Consolidar previsão e carteira em planilha", raia: 0, col: 1, min: 240, freq: 4, cargo: P.planejador, sis: [S.planilha, S.erp], modo: "hibrida" },
    { id: "p2", label: "Rodar MRP e revisar sugestões uma a uma", raia: 0, col: 2, min: 180, freq: 4, cargo: P.planejador, sis: [S.erp], modo: "hibrida" },
    { id: "d1", tipo: "decisao", label: "Falta de material?", raia: 0, col: 3 },
    { id: "p3", label: "Negociar antecipação com fornecedor", raia: 1, col: 4, min: 60, freq: 30, cargo: P.comprador, sis: [S.erp], modo: "hibrida" },
    { id: "p4", label: "Programar sequência da fábrica em planilha", raia: 0, col: 4, min: 120, freq: 20, cargo: P.programador, sis: [S.planilha], modo: "manual" },
    { id: "p5", label: "Liberar e imprimir ordens de produção", raia: 0, col: 5, min: 5, freq: OP, cargo: P.programador, sis: [S.erp], modo: "hibrida" },
    { id: "p6", label: "Apontar produção em papel e digitar no ERP", raia: 2, col: 6, min: 6, freq: OP, cargo: P.lider, sis: [S.erp], modo: "hibrida" },
    { id: "d2", tipo: "decisao", label: "Quebra ou pedido urgente?", raia: 0, col: 7 },
    { id: "p7", label: "Reprogramar a planilha e avisar a fábrica", raia: 1, col: 8, min: 45, freq: 25, cargo: P.programador, sis: [S.planilha], modo: "manual" },
    { id: "fim", tipo: "fim", label: "OPs do dia encerradas", raia: 0, col: 8 },
  ], LIGS_PCP);
  const proposto = montar(raias, [
    { id: "ini", tipo: "inicio", label: "Demanda e carteira do mês", raia: 0, col: 0 },
    { id: "p1", label: "S&OP mensal com demanda consolidada no ERP", raia: 0, col: 1, min: 90, freq: 4, cargo: P.planejador, sis: [S.erp], modo: "hibrida" },
    { id: "p2", label: "MRP com mensagens de exceção", raia: 0, col: 2, min: 60, freq: 4, cargo: P.planejador, sis: [S.erp], modo: "sistema" },
    { id: "d1", tipo: "decisao", label: "Falta de material?", raia: 0, col: 3 },
    { id: "p3", label: "Negociar antecipação com fornecedor", raia: 1, col: 4, min: 60, freq: 15, cargo: P.comprador, sis: [S.erp], modo: "hibrida" },
    { id: "p4", label: "Sequenciar no APS (capacidade finita)", raia: 0, col: 4, min: 30, freq: 20, cargo: P.programador, sis: [SP.aps], modo: "sistema" },
    { id: "p5", label: "Liberar OPs eletrônicas para o chão de fábrica", raia: 0, col: 5, min: 1, freq: OP, cargo: P.programador, sis: [S.erp, SP.mes], modo: "automatica" },
    { id: "p6", label: "Apontar produção no MES (coletor)", raia: 2, col: 6, min: 1.5, freq: OP, cargo: P.lider, sis: [SP.mes], modo: "sistema" },
    { id: "d2", tipo: "decisao", label: "Quebra ou pedido urgente?", raia: 0, col: 7 },
    { id: "p7", label: "Reprogramar no APS com simulação", raia: 1, col: 8, min: 15, freq: 12, cargo: P.programador, sis: [SP.aps], modo: "sistema" },
    { id: "fim", tipo: "fim", label: "OPs do dia encerradas", raia: 0, col: 8 },
  ], LIGS_PCP);
  return { atual, proposto };
}
const PREMISSA_PCP =
  "Boas práticas de planejamento e controle da produção: S&OP → plano mestre (MPS) → MRP → programação com capacidade (CRP/APS) → liberação de OP → controle da atividade de produção (apontamento).\n" +
  "Proposto: S&OP no ERP, MRP por exceção, APS para sequenciar e MES para apontar no chão de fábrica; faltas de material caem de 30 para 15/mês e reprogramações de 25 para 12/mês.\n" +
  "Volumes hipotéticos de demonstração: fábrica média, 20 dias úteis/mês, 60 ordens de produção/dia; custos/hora com encargos CLT e benefícios.";

// ---------- Montagem ----------

/** Mantém no cadastro só os cargos e sistemas usados pelos fluxos (modelo enxuto). */
function podarCadastro(cliente: Cliente): Cliente {
  const nos = cliente.fluxos.flatMap((f) => [...f.atual.nodes, ...(f.proposto?.nodes ?? [])]);
  const cargos = new Set([...nos.map((n) => n.data.cargoId), ...nos.flatMap((n) => n.data.envolvidosIds ?? [])].filter(Boolean));
  const sistemas = new Set(nos.flatMap((n) => n.data.sistemaIds ?? []));
  const recursos = new Set(nos.flatMap((n) => n.data.recursoIds ?? []));
  return {
    ...cliente,
    cargos: cliente.cargos.filter((c) => cargos.has(c.id)),
    sistemas: cliente.sistemas.filter((s) => sistemas.has(s.id)),
    recursos: (cliente.recursos ?? []).filter((r) => recursos.has(r.id)),
  };
}

function clienteDeUmFluxo(
  nomeCliente: string,
  nomeFluxo: string,
  origemModelo: IdModelo,
  prefixoId: string,
  cenarios: { atual: Cenario; proposto: Cenario },
  premissas: string,
  cargos: Cargo[],
  sistemas: Sistema[],
  recursos: Recurso[] = RECURSOS,
): Cliente {
  const agora = agoraISO();
  const fluxo: Fluxo = {
    id: novoId(`flx-${prefixoId}-`),
    exemplo: true,
    nome: nomeFluxo,
    atual: cenarios.atual,
    proposto: cenarios.proposto,
    premissas,
    criadoEm: agora,
    atualizadoEm: agora,
  };
  return podarCadastro({
    id: novoId(`cli-modelo-${prefixoId}-`),
    exemplo: true,
    origemModelo,
    nome: nomeCliente,
    cargos: structuredClone(cargos).map((item) => ({ ...item, exemplo: true })),
    sistemas: structuredClone(sistemas).map((item) => ({ ...item, exemplo: true })),
    // v0.6.0: os recursos usados pelas atividades vêm junto (antes ficavam de fora nos modelos de um fluxo).
    recursos: structuredClone(recursos).map((item) => ({ ...item, exemplo: true })),
    fluxos: [fluxo],
    criadoEm: agora,
    atualizadoEm: agora,
  });
}

export const MODELOS: Modelo[] = [
  // ---------- Essenciais de logística (80/20) ----------
  {
    id: "recebimento",
    area: "Armazém",
    essencial: true,
    frente: "Recebimento",
    referencia: "Boas práticas de armazenagem — receber e verificar o produto (ASN, NF × PO, conferência)",
    nome: "Recebimento",
    descricao: "NF × PO no papel e digitação no WMS → ASN automático, coletor RF e LPN gerada na hora.",
    criar: () => {
      const c = essencialRecebimento();
      return clienteDeUmFluxo("Recebimento — Armazém", "Recebimento", "recebimento", "receb", c, PREMISSAS.recebimento, CARGOS, SISTEMAS);
    },
  },
  {
    id: "armazenagem",
    area: "Armazém",
    essencial: true,
    frente: "Armazenagem",
    referencia: "Boas práticas de armazenagem — transferir o produto ao estoque (armazenagem dirigida, endereçamento)",
    nome: "Armazenagem",
    descricao: "Lista impressa e baixa em lote → armazenagem dirigida no coletor e saldo em tempo real.",
    criar: () =>
      clienteDeUmFluxo("Armazenagem — Armazém", "Armazenagem", "armazenagem", "armaz", essencialArmazenagem(),
        PREMISSAS.putaway + "\nProposto: tarefa dirigida no coletor, bipagem de endereço + LPN e baixa em tempo real; endereços divergentes caem de 120 para 48/mês.", CARGOS, SISTEMAS),
  },
  {
    id: "picking",
    area: "Armazém",
    essencial: true,
    frente: "Separação",
    referencia: "Boas práticas de armazenagem — separar o produto (ondas, rota, conferência por exceção)",
    nome: "Separação de pedidos",
    descricao: "Lista em papel e conferência 100% → ondas no WMS, rota otimizada e conferência por exceção.",
    criar: () =>
      clienteDeUmFluxo("Separação — Armazém", "Separação de pedidos", "picking", "picking", essencialPicking(), PREMISSAS.separacao, CARGOS, SISTEMAS),
  },
  {
    id: "inventario",
    area: "Armazém",
    essencial: true,
    frente: "Inventário",
    referencia: "Boas práticas de inventário — contagem cíclica ABC e acuracidade de inventário",
    nome: "Inventário cíclico",
    descricao: "Contagem em papel e ajuste manual → tarefas ABC no WMS e contagem por coletor.",
    criar: () => clienteDeUmFluxo("Inventário cíclico — Armazém", "Inventário cíclico", "inventario", "invent", essencialInventario(), PREMISSAS.inventario, CARGOS, SISTEMAS),
  },
  {
    id: "expedicao",
    area: "Armazém",
    essencial: true,
    frente: "Expedição",
    referencia: "Boas práticas de armazenagem — carregar, emitir documentos e expedir",
    nome: "Expedição",
    descricao: "Conferência manual de romaneio → leitura × manifesto e rastreio automático no TMS.",
    criar: () =>
      clienteDeUmFluxo("Expedição — Armazém", "Expedição", "expedicao", "exped", essencialExpedicao(expedicaoProposto()),
        PREMISSAS.expedicao + "\nProposto: agrupamento por rota no WMS, conferência por leitura de código e rastreio automático; faltas/avarias caem de 24 para 10/mês.", CARGOS, SISTEMAS),
  },
  // ---------- Mais modelos ----------
  {
    id: "armazem",
    area: "Armazém",
    nome: NOME_MODELO_ARMAZEM_REFERENCIA,
    descricao: "9 fluxos do recebimento à expedição, com subprocessos e o ciclo do pedido.",
    criar: criarClienteModeloArmazemReferencia,
  },
  {
    id: "devolucoes",
    area: "Armazém",
    nome: "Devoluções (logística reversa)",
    descricao: "Entrada e disposição manuais → RMA por leitura de código, regras de disposição e estorno automático.",
    criar: () =>
      clienteDeUmFluxo("Devoluções — Logística reversa", "Devoluções (logística reversa)", "devolucoes", "devol", { atual: devolucoes(), proposto: devolucoesProposto() },
        PREMISSAS.devolucoes + "\nProposto: RMA pré-aprovado no portal, coletor na inspeção e disposição por regra.", CARGOS, SISTEMAS),
  },
  {
    id: "pcp",
    area: "Produção",
    nome: "PCP — do plano à ordem de produção",
    descricao: "Planilhas e apontamento em papel → S&OP no ERP, APS e apontamento no MES.",
    criar: () =>
      clienteDeUmFluxo("PCP — Planejamento e controle da produção", "PCP — do plano à ordem de produção", "pcp", "pcp", pcp(), PREMISSA_PCP, CARGOS_PCP, SISTEMAS_PCP, []),
  },
  {
    id: "cd-exemplo",
    area: "Armazém",
    somenteClienteNovo: true,
    nome: "CD Exemplo — Recebimento e armazenagem",
    descricao: "Fila, papel e planilha → janela de doca, ASN, conferência por coletor e armazenagem dirigida. Referência de boas práticas de armazenagem.",
    criar: () => clienteDeUmFluxo(
      NOME_CLIENTE_CD_EXEMPLO, NOME_FLUXO_CD_EXEMPLO, "cd-exemplo", "cd-exemplo", cenariosCdExemplo(),
      PREMISSAS_CD_EXEMPLO, CARGOS_CD_EXEMPLO, SISTEMAS_CD_EXEMPLO, RECURSOS_CD_EXEMPLO,
    ),
  },
];

export function modelo(id: IdModelo): Modelo {
  const m = MODELOS.find((x) => x.id === id);
  if (!m) throw new Error(`Modelo desconhecido: ${id}`);
  return m;
}

/** Cliente novo a partir do modelo (ids novos a cada chamada: nunca sobrescreve nada). */
export function criarClienteDeModelo(id: IdModelo): Cliente {
  return modelo(id).criar();
}

export function encontrarClienteDeModelo(clientes: Cliente[], origemModelo: string | undefined): Cliente | undefined {
  if (!origemModelo) return undefined;
  return clientes.find((cliente) => cliente.origemModelo === origemModelo);
}

/** Usado dentro da atualização da lista para verificar a origem no momento da gravação. */
export function criarCopiaModelo(clientes: Cliente[], modelo: Cliente, nome: string, permitirNova = false): Cliente[] {
  if (clientes.some((cliente) => cliente.id === modelo.id)) return clientes;
  if (!permitirNova && encontrarClienteDeModelo(clientes, modelo.origemModelo)) return clientes;
  return [...clientes, removerSelosExemplo({ ...modelo, nome })];
}

/** Junta os fluxos e o cadastro de `m` no cliente; o que já existe no cliente (mesmo id) vale. */
function mesclar(cliente: Cliente, m: Cliente): Cliente {
  const cargos = new Set(cliente.cargos.map((c) => c.id));
  const sistemas = new Set(cliente.sistemas.map((s) => s.id));
  const recursos = new Set((cliente.recursos ?? []).map((r) => r.id));
  return {
    ...cliente,
    cargos: [...cliente.cargos, ...m.cargos.filter((c) => !cargos.has(c.id))],
    sistemas: [...cliente.sistemas, ...m.sistemas.filter((s) => !sistemas.has(s.id))],
    recursos: [...(cliente.recursos ?? []), ...(m.recursos ?? []).filter((r) => !recursos.has(r.id))],
    fluxos: [...cliente.fluxos, ...m.fluxos],
    atualizadoEm: agoraISO(),
  };
}

/**
 * Adiciona os fluxos do modelo ao cliente aberto. Cargos e sistemas entram pelo id; se o cliente
 * já tem um com o mesmo id, o dele vale (os valores do cliente nunca são sobrescritos).
 */
export function adicionarModeloAoCliente(cliente: Cliente, id: IdModelo): { cliente: Cliente; fluxoId: string } {
  const origem = modelo(id);
  if (origem.somenteClienteNovo) throw new Error("Este modelo só pode ser usado para criar um cliente novo.");
  const m = removerSelosExemplo(origem.criar());
  return {
    cliente: mesclar(cliente, m),
    // Abre o último fluxo do modelo (no armazém, o ciclo do pedido; nos demais, o único).
    fluxoId: m.fluxos[m.fluxos.length - 1].id,
  };
}

// ---------- Pacote Essenciais 80/20: as 5 frentes num cliente só ----------
export const MODELOS_ESSENCIAIS = MODELOS.filter((m) => m.essencial);
export const NOME_PACOTE_ESSENCIAIS = "Armazém — Essenciais 80/20";

/** Cliente novo com as 5 frentes essenciais (recebimento → expedição), cada uma com Atual × Proposto. */
export function criarClienteEssenciais(): Cliente {
  const agora = agoraISO();
  const vazio: Cliente = { id: novoId("cli-modelo-essenciais-"), nome: NOME_PACOTE_ESSENCIAIS, exemplo: true, origemModelo: "essenciais", cargos: [], sistemas: [], recursos: [], fluxos: [], criadoEm: agora, atualizadoEm: agora };
  return MODELOS_ESSENCIAIS.reduce((c, m) => mesclar(c, m.criar()), vazio);
}

/** Adiciona as 5 frentes ao cliente aberto (nada é sobrescrito); abre a primeira (Recebimento). */
export function adicionarEssenciaisAoCliente(cliente: Cliente): { cliente: Cliente; fluxoId: string } {
  const m = removerSelosExemplo(criarClienteEssenciais());
  return { cliente: mesclar(cliente, m), fluxoId: m.fluxos[0].id };
}

export type ResumoModelo = {
  fluxos: number;
  atualMensal: number;
  economiaMensal: number | null;
  /** Atividades do Atual do fluxo principal e tamanho do cadastro que vem junto. */
  atividades: number;
  cargos: number;
  recursos: number;
  sistemas: number;
};

/** Números do cartão do modelo: custo atual e economia líquida do fluxo principal. */
/** Números do fluxo principal (o último; no armazém é o ciclo completo, que já soma os subprocessos). */
export function resumoModelo(id: IdModelo): ResumoModelo {
  const c = criarClienteDeModelo(id);
  const f = c.fluxos[c.fluxos.length - 1];
  const atual = resumoCenario(f.atual, c, undefined, "atual");
  const atividades = c.fluxos.length > 1
    ? c.fluxos.reduce((n, x) => n + x.atual.nodes.filter((no) => no.type === "etapa").length, 0)
    : f.atual.nodes.filter((no) => no.type === "etapa").length;
  return {
    fluxos: c.fluxos.length,
    atualMensal: atual.totalMensal,
    economiaMensal: f.proposto ? compararCenarios(f.atual, f.proposto, c).resultadoLiquidoMensal : null,
    atividades,
    cargos: c.cargos.length,
    recursos: (c.recursos ?? []).length,
    sistemas: c.sistemas.length,
  };
}

/** Soma do pacote 80/20: custo Atual e economia das 5 frentes. */
export function resumoEssenciais(): { fluxos: number; atualMensal: number; economiaMensal: number } {
  const c = criarClienteEssenciais();
  let atualMensal = 0;
  let economiaMensal = 0;
  for (const f of c.fluxos) {
    atualMensal += resumoCenario(f.atual, c, undefined, "atual").totalMensal;
    if (f.proposto) economiaMensal += compararCenarios(f.atual, f.proposto, c).resultadoLiquidoMensal;
  }
  return { fluxos: c.fluxos.length, atualMensal, economiaMensal };
}

export { BASE as BASE_MODELOS };
