import { INFO_ELEMENTO } from "./elementos.ts";
import { agoraISO, novoId } from "./id.ts";
import { atribuirRaias } from "./raias.ts";
import type { Aresta, Cargo, Cenario, Cliente, EtapaNode, Fluxo, ModoExecucao, Recurso, Sistema, TipoNo } from "./tipos.ts";

// Cliente-modelo de consultoria: armazém de porte médio desenhado segundo as boas práticas
// de armazenagem (receiving → putaway → replenishment → picking → packing → shipping, inventário
// cíclico e logística reversa). Volumes e custos são HIPOTÉTICOS, para demonstração.
// Base: 20 dias úteis/mês, 15 cargas recebidas/dia, 400 pedidos expedidos/dia.

export const NOME_MODELO_ARMAZEM_REFERENCIA = "Armazém de referência — ciclo completo";

// ---------- Gente (R$/h com encargos e benefícios, armazém médio SP) ----------
// R$/h = (salário de admissão mediano SP × 1,66 de encargos CLT + R$ 900 de benefícios) ÷ 220 h.
// Salários: Novo CAGED/MTE, set/2025–ago/2026 (via divulgavagas.com.br e salario.com.br). Ver docs/modelo-armazem-referencia.md.
export const C = {
  confRec: "car-conferente-recebimento",
  empilhadeira: "car-operador-empilhadeira",
  separador: "car-separador",
  embalador: "car-embalador",
  confExp: "car-conferente-expedicao",
  inventario: "car-analista-inventario",
  supervisor: "car-supervisor-armazem",
  qualidade: "car-analista-devolucoes-qualidade",
} as const;

export const CARGOS: Cargo[] = [
  { id: C.confRec, nome: "Conferente de recebimento", custoHora: 21.5 },
  { id: C.empilhadeira, nome: "Operador de empilhadeira", custoHora: 24 },
  { id: C.separador, nome: "Separador", custoHora: 20 },
  { id: C.embalador, nome: "Embalador", custoHora: 19 },
  { id: C.confExp, nome: "Conferente de expedição", custoHora: 21.5 },
  { id: C.inventario, nome: "Analista de inventário", custoHora: 31.5 },
  { id: C.supervisor, nome: "Supervisor de armazém", custoHora: 39 },
  { id: C.qualidade, nome: "Analista de devoluções / qualidade", custoHora: 31.5 },
];

// ---------- Sistemas (logos sem marca: a tela mostra a inicial) ----------
// Mensalidades de referência BR 2025/2026: WMS mid-market SaaS (faixa ~R$ 2,5–6 mil); ERP mid-market;
// coletor RF = ~10 coletores locados (~R$ 190/un); TMS leve/portal (faixa ~R$ 400–1.300).
export const S = {
  wms: "sis-wms",
  erp: "sis-erp",
  rf: "sis-coletor-rf",
  tms: "sis-tms",
  planilha: "sis-planilha-excecoes",
} as const;

export const SISTEMAS: Sistema[] = [
  { id: S.wms, nome: "WMS", logo: null, custoMensal: 4500, custoPorUso: 0.02 },
  { id: S.erp, nome: "ERP / pedidos", logo: null, custoMensal: 2500, custoPorUso: null },
  { id: S.rf, nome: "Coletor RF / aplicativo móvel", logo: null, custoMensal: 1900, custoPorUso: null },
  { id: S.tms, nome: "TMS leve / portal de transportadoras", logo: null, custoMensal: 800, custoPorUso: 0.5 },
  { id: S.planilha, nome: "Planilha de exceções", logo: null, custoMensal: 0, custoPorUso: null },
];

// ---------- Recursos físicos (v0.5.5) ----------
// Equipamentos do chão do armazém. O coletor RF já está em Sistemas (locação + app), por isso não
// se repete aqui. Valores HIPOTÉTICOS de locação mensal por unidade (BR 2026). Não entram no custo
// das atividades: aparecem no cadastro e no relatório.
export const R = {
  empilhadeira: "rec-empilhadeira-retratil",
  paleteira: "rec-paleteira-eletrica",
  docaRec: "rec-docas-recebimento",
  docaExp: "rec-docas-expedicao",
  impressora: "rec-impressora-etiquetas",
} as const;

// v0.5.6: dimensionamento de demonstração. Empilhadeiras/paleteiras pela locação mensal ÷ 176 h de
// referência (1 turno); impressora com R$/h direto; docas próprias com R$ 0/h (sem locação).
export const RECURSOS: Recurso[] = [
  { id: R.empilhadeira, nome: "Empilhadeira retrátil", tipo: "empilhadeira", quantidade: 3, horasPrevistas: 150, modoCusto: "mensal", custoHora: null, custoMensal: 6500, horasReferencia: 176, notas: "Locação com manutenção; armazenagem e reabastecimento." },
  { id: R.paleteira, nome: "Paleteira elétrica", tipo: "empilhadeira", quantidade: 4, horasPrevistas: 120, modoCusto: "mensal", custoHora: null, custoMensal: 1800, horasReferencia: 176, notas: "Separação e movimentação no piso." },
  { id: R.docaRec, nome: "Docas de recebimento", tipo: "doca", quantidade: 3, horasPrevistas: 176, modoCusto: "hora", custoHora: 0, custoMensal: null, horasReferencia: 176, notas: "Ativo próprio: sem locação (R$ 0/h)." },
  { id: R.docaExp, nome: "Docas de expedição", tipo: "doca", quantidade: 4, horasPrevistas: 176, modoCusto: "hora", custoHora: 0, custoMensal: null, horasReferencia: 176, notas: "Ativo próprio: sem locação (R$ 0/h)." },
  { id: R.impressora, nome: "Impressora de etiquetas", tipo: "impressora", quantidade: 2, horasPrevistas: 160, modoCusto: "hora", custoHora: 2, custoMensal: null, horasReferencia: 176, notas: "Etiquetas de volume e de palete; R$/h com suprimentos." },
];

/** Vínculo de demonstração: cada cargo de chão usa o seu equipamento típico. */
const RECURSOS_POR_CARGO: Record<string, string[]> = {
  [C.confRec]: [R.docaRec],
  [C.empilhadeira]: [R.empilhadeira],
  [C.separador]: [R.paleteira],
  [C.embalador]: [R.impressora],
  [C.confExp]: [R.docaExp],
};

// ---------- Mini-DSL de desenho: raias horizontais por área, colunas fixas ----------
// v0.7.0: 220 (era 180) — o resumo de longe dos cards cabe na raia, sem cobrir a raia de baixo.
const ALTURA_RAIA = 220;
const X0 = 240; // espaço do rótulo da raia (de longe, o cabeçalho cabe aqui: LARGURA_CABECALHO_RAIA_DISTANTE)
const COLUNA = 250;

export type Passo = {
  id: string;
  label: string;
  raia: number;
  col: number;
  tipo?: Exclude<TipoNo, "raia">;
  min?: number;
  freq?: number;
  cargo?: string | null;
  sis?: string[];
  modo?: ModoExecucao;
  ref?: string;
  /** Cargos que também participam (multi-pessoa; não entram no custo). */
  env?: string[];
  /** Recursos explícitos (substitui o vínculo padrão por cargo). */
  rec?: string[];
};
/** [origem, destino, rótulo, saída "baixo" da decisão, é retorno] */
export type Lig = [string, string, string?, ("baixo" | null)?, boolean?];

export function montar(raias: string[], passos: Passo[], ligs: Lig[]): Cenario {
  const ultimaCol = Math.max(...passos.map((p) => p.col));
  const largura = X0 + (ultimaCol + 1) * COLUNA + 40;
  const nosRaia: EtapaNode[] = raias.map((nome, i) => ({
    id: `raia-${i + 1}`,
    type: "raia",
    position: { x: 0, y: i * ALTURA_RAIA },
    style: { width: largura, height: ALTURA_RAIA },
    zIndex: -1,
    data: {
      label: nome,
      tempoMinutos: 0,
      frequenciaMensal: 0,
      cargoId: null,
      custoHoraManual: null,
      sistemaIds: [],
      modo: "manual",
      raiaTipo: "area",
      raiaRefId: null,
    },
  }));
  const nos: EtapaNode[] = passos.map((p) => {
    const tipo = p.tipo ?? "etapa";
    const info = INFO_ELEMENTO[tipo];
    const atividade = tipo === "etapa";
    const sis = p.sis ?? [];
    return {
      id: p.id,
      type: tipo,
      position: {
        x: X0 + p.col * COLUNA + (INFO_ELEMENTO.etapa.largura - info.largura) / 2,
        y: p.raia * ALTURA_RAIA + 16 + (ALTURA_RAIA - 16 - info.altura) / 2,
      },
      data: {
        label: p.label,
        tempoMinutos: atividade ? (p.min ?? 0) : 0,
        frequenciaMensal: atividade ? (p.freq ?? 0) : 0,
        cargoId: atividade ? (p.cargo ?? null) : null,
        custoHoraManual: null,
        sistemaIds: atividade ? sis : [],
        ...(atividade && p.rec
          ? { recursoIds: [...p.rec] }
          : atividade && p.cargo && RECURSOS_POR_CARGO[p.cargo]
            ? { recursoIds: [...RECURSOS_POR_CARGO[p.cargo]] }
            : {}),
        ...(atividade && p.env?.length ? { envolvidosIds: p.env.filter((e) => e !== p.cargo) } : {}),
        modo: p.modo ?? (sis.length ? "hibrida" : "manual"),
        ...(tipo === "subprocesso" ? { fluxoRefId: p.ref ?? null } : {}),
      },
    };
  });
  const edges: Aresta[] = ligs.map(([source, target, rotulo, handle, retorno]) => ({
    id: `lig-${source}-${target}`,
    source,
    target,
    sourceHandle: handle ?? null,
    targetHandle: null,
    data: { rotulo: rotulo ?? "", tipo: retorno ? "retorno" : "normal" },
  }));
  return atribuirRaias({ nodes: [...nosRaia, ...nos], edges });
}

export const linha = (ids: string[]): Lig[] => ids.slice(1).map((id, i) => [ids[i], id]);

// ---------- 1. Recebimento ----------
export function recebimento(): { atual: Cenario; proposto: Cenario } {
  const raias = ["Recebimento", "Qualidade"];
  const F = 300; // 15 cargas/dia × 20 dias
  const ligs: Lig[] = [
    ...linha(["ini", "r1", "r2", "r3", "r4", "d1"]),
    ["d1", "q1", "Sim", "baixo"],
    ["d1", "r5", "Não"],
    ["q1", "r5"],
    ...linha(["r5", "r6", "fim"]),
  ];
  const atual = montar(raias, [
    { id: "ini", tipo: "inicio", label: "Carga na doca", raia: 0, col: 0 },
    { id: "r1", label: "Agendar e posicionar veículo na doca", raia: 0, col: 1, min: 10, freq: F, cargo: C.confRec, sis: [S.planilha], modo: "manual" },
    { id: "r2", label: "Conferir NF × pedido de compra", raia: 0, col: 2, min: 20, freq: F, cargo: C.confRec, sis: [S.erp], modo: "hibrida" },
    { id: "r3", label: "Descarregar carga", raia: 0, col: 3, min: 30, freq: F, cargo: C.empilhadeira, modo: "manual" },
    { id: "r4", label: "Inspecionar quantidade, avaria e lote/validade", raia: 0, col: 4, min: 30, freq: F, cargo: C.confRec, modo: "manual" },
    { id: "d1", tipo: "decisao", label: "Divergência?", raia: 0, col: 5 },
    { id: "q1", label: "Tratar exceção com fornecedor (falta/sobra/avaria)", raia: 1, col: 6, min: 40, freq: 45, cargo: C.qualidade, sis: [S.planilha, S.erp], modo: "hibrida" },
    { id: "r5", label: "Registrar recebimento no WMS (digitação do papel)", raia: 0, col: 6, min: 15, freq: F, cargo: C.confRec, sis: [S.wms], modo: "hibrida" },
    { id: "r6", label: "Etiquetar paletes (LPN) e liberar para armazenagem", raia: 0, col: 7, min: 15, freq: F, cargo: C.confRec, sis: [S.wms], modo: "hibrida" },
    { id: "fim", tipo: "fim", label: "Liberado p/ armazenar", raia: 0, col: 8 },
  ], ligs);
  const proposto = montar(raias, [
    { id: "ini", tipo: "inicio", label: "Carga na doca", raia: 0, col: 0 },
    { id: "r1", label: "Agendamento de doca pelo portal", raia: 0, col: 1, min: 3, freq: F, cargo: C.confRec, sis: [S.tms], modo: "sistema" },
    { id: "r2", label: "Validar ASN × pedido de compra automaticamente", raia: 0, col: 2, min: 1, freq: F, cargo: C.confRec, sis: [S.wms, S.erp], modo: "automatica" },
    { id: "r3", label: "Descarregar carga", raia: 0, col: 3, min: 30, freq: F, cargo: C.empilhadeira, modo: "manual" },
    { id: "r4", label: "Inspecionar com coletor RF (bipar lote/validade)", raia: 0, col: 4, min: 20, freq: F, cargo: C.confRec, sis: [S.rf, S.wms], modo: "hibrida" },
    { id: "d1", tipo: "decisao", label: "Divergência?", raia: 0, col: 5 },
    { id: "q1", label: "Tratar exceção com fornecedor (falta/sobra/avaria)", raia: 1, col: 6, min: 30, freq: 24, cargo: C.qualidade, sis: [S.wms, S.erp], modo: "hibrida" },
    { id: "r5", label: "Confirmar recebimento no WMS em tempo real", raia: 0, col: 6, min: 3, freq: F, cargo: C.confRec, sis: [S.rf, S.wms], modo: "sistema" },
    { id: "r6", label: "Gerar LPN e tarefa de armazenagem", raia: 0, col: 7, min: 2, freq: F, cargo: C.confRec, sis: [S.wms], modo: "automatica" },
    { id: "fim", tipo: "fim", label: "Liberado p/ armazenar", raia: 0, col: 8 },
  ], ligs);
  return { atual, proposto };
}

// ---------- 2. Putaway ----------
export function putaway(): Cenario {
  const F = 2400; // 300 cargas × 8 paletes
  return montar(["Estoque", "Inventário"], [
    { id: "ini", tipo: "inicio", label: "Palete na área de espera", raia: 0, col: 0 },
    { id: "p1", label: "Receber tarefa de armazenagem do WMS (lista impressa)", raia: 0, col: 1, min: 1, freq: F, cargo: C.empilhadeira, sis: [S.wms], modo: "hibrida" },
    { id: "p2", label: "Deslocar até o endereço sugerido", raia: 0, col: 2, min: 3, freq: F, cargo: C.empilhadeira, modo: "manual" },
    { id: "p3", label: "Confirmar endereço (etiqueta da posição)", raia: 0, col: 3, min: 1, freq: F, cargo: C.empilhadeira, modo: "manual" },
    { id: "d1", tipo: "decisao", label: "Endereço divergente ou ocupado?", raia: 0, col: 4 },
    { id: "p4", label: "Definir endereço alternativo e registrar ocorrência", raia: 1, col: 5, min: 10, freq: 120, cargo: C.supervisor, sis: [S.wms, S.planilha], modo: "hibrida" },
    { id: "p5", label: "Baixar tarefa no WMS (lote no fim do turno)", raia: 0, col: 5, min: 1.5, freq: F, cargo: C.confRec, sis: [S.wms], modo: "hibrida" },
    { id: "fim", tipo: "fim", label: "Estoque disponível", raia: 0, col: 6 },
  ], [
    ...linha(["ini", "p1", "p2", "p3", "d1"]),
    ["d1", "p4", "Sim", "baixo"],
    ["d1", "p5", "Não"],
    ["p4", "p3", "", null, true],
    ["p5", "fim"],
  ]);
}

// ---------- 3. Reabastecimento ----------
function reabastecimento(): Cenario {
  const F = 800; // 40 reabastecimentos/dia
  return montar(["Separação", "Estoque", "Inventário"], [
    { id: "ini", tipo: "inicio", label: "Separação abaixo do mínimo", raia: 0, col: 0 },
    { id: "a1", label: "Identificar ruptura/mínimo e avisar (rádio)", raia: 0, col: 1, min: 4, freq: F, cargo: C.separador, modo: "manual" },
    { id: "a2", label: "Gerar tarefa de reabastecimento no WMS", raia: 1, col: 2, min: 3, freq: F, cargo: C.supervisor, sis: [S.wms], modo: "hibrida" },
    { id: "a3", label: "Mover palete da reserva para a separação", raia: 1, col: 3, min: 12, freq: F, cargo: C.empilhadeira, modo: "manual" },
    { id: "d1", tipo: "decisao", label: "Divergência de quantidade?", raia: 1, col: 4 },
    { id: "a5", label: "Abrir contagem pontual da posição", raia: 2, col: 5, min: 15, freq: 40, cargo: C.inventario, sis: [S.wms], modo: "hibrida" },
    { id: "a4", label: "Confirmar reabastecimento no WMS", raia: 1, col: 6, min: 2, freq: F, cargo: C.empilhadeira, sis: [S.wms], modo: "hibrida" },
    { id: "fim", tipo: "fim", label: "Separação abastecida", raia: 0, col: 7 },
  ], [
    ...linha(["ini", "a1", "a2", "a3", "d1"]),
    ["d1", "a5", "Sim", "baixo"],
    ["d1", "a4", "Não"],
    ["a5", "a4"],
    ["a4", "fim"],
  ]);
}

// ---------- 4. Separação (picking) ----------
export function separacao(): { atual: Cenario; proposto: Cenario } {
  const raias = ["Separação", "Estoque"];
  const P = 8000; // 400 pedidos/dia
  const O = 160; // 8 ondas/dia
  const ligs: Lig[] = [
    ...linha(["ini", "s1", "s2", "s3", "d1"]),
    ["d1", "s4", "Sim", "baixo"],
    ["d1", "s5", "Não"],
    ["s4", "s5"],
    ...linha(["s5", "s6", "fim"]),
  ];
  const atual = montar(raias, [
    { id: "ini", tipo: "inicio", label: "Pedidos liberados no ERP", raia: 0, col: 0 },
    { id: "s1", label: "Montar onda e imprimir listas de separação", raia: 0, col: 1, min: 20, freq: O, cargo: C.supervisor, sis: [S.erp, S.wms], modo: "hibrida" },
    { id: "s2", label: "Deslocar pela sequência de endereços (papel)", raia: 0, col: 2, min: 5, freq: P, cargo: C.separador, modo: "manual" },
    { id: "s3", label: "Coletar itens conforme lista", raia: 0, col: 3, min: 3, freq: P, cargo: C.separador, modo: "manual" },
    { id: "d1", tipo: "decisao", label: "Falta no endereço?", raia: 0, col: 4 },
    { id: "s4", label: "Tratar falta: reabastecer ou cortar item", raia: 1, col: 5, min: 15, freq: 400, cargo: C.supervisor, sis: [S.wms, S.planilha], modo: "hibrida" },
    { id: "s5", label: "Conferência da separação 100% manual", raia: 0, col: 5, min: 3, freq: P, cargo: C.confExp, modo: "manual" },
    { id: "s6", label: "Levar à área de expedição e baixar no WMS", raia: 0, col: 6, min: 2, freq: P, cargo: C.separador, sis: [S.wms], modo: "hibrida" },
    { id: "fim", tipo: "fim", label: "Pedido na expedição", raia: 0, col: 7 },
  ], ligs);
  const proposto = montar(raias, [
    { id: "ini", tipo: "inicio", label: "Pedidos liberados no ERP", raia: 0, col: 0 },
    { id: "s1", label: "WMS libera ondas otimizadas", raia: 0, col: 1, min: 5, freq: O, cargo: C.supervisor, sis: [S.erp, S.wms], modo: "automatica" },
    { id: "s2", label: "Deslocar em rota otimizada pelo WMS", raia: 0, col: 2, min: 3, freq: P, cargo: C.separador, sis: [S.rf, S.wms], modo: "sistema" },
    { id: "s3", label: "Coletar com coletor RF (bipar endereço e item)", raia: 0, col: 3, min: 2.5, freq: P, cargo: C.separador, sis: [S.rf, S.wms], modo: "sistema" },
    { id: "d1", tipo: "decisao", label: "Falta no endereço?", raia: 0, col: 4 },
    { id: "s4", label: "Tratar falta: reabastecer ou cortar item", raia: 1, col: 5, min: 15, freq: 120, cargo: C.supervisor, sis: [S.wms], modo: "hibrida" },
    { id: "s5", label: "Conferência por exceção (validação no RF)", raia: 0, col: 5, min: 0.5, freq: P, cargo: C.confExp, sis: [S.rf, S.wms], modo: "sistema" },
    { id: "s6", label: "Confirmar chegada à expedição no coletor", raia: 0, col: 6, min: 0.5, freq: P, cargo: C.separador, sis: [S.rf, S.wms], modo: "sistema" },
    { id: "fim", tipo: "fim", label: "Pedido na expedição", raia: 0, col: 7 },
  ], ligs);
  return { atual, proposto };
}

// ---------- 5. Embalagem ----------
function embalagem(): Cenario {
  const P = 8000;
  return montar(["Expedição", "Qualidade"], [
    { id: "ini", tipo: "inicio", label: "Pedido na expedição", raia: 0, col: 0 },
    { id: "e1", label: "Conferir itens × pedido", raia: 0, col: 1, min: 3, freq: P, cargo: C.embalador, sis: [S.wms], modo: "hibrida" },
    { id: "d1", tipo: "decisao", label: "Divergência no pedido?", raia: 0, col: 2 },
    { id: "e2", label: "Corrigir com a separação e registrar não conformidade", raia: 1, col: 3, min: 10, freq: 160, cargo: C.qualidade, sis: [S.planilha], modo: "manual" },
    { id: "e3", label: "Embalar, pesar e cubar volume", raia: 0, col: 3, min: 4, freq: P, cargo: C.embalador, modo: "manual" },
    { id: "e4", label: "Etiquetar volume da transportadora", raia: 0, col: 4, min: 1, freq: P, cargo: C.embalador, sis: [S.wms, S.tms], modo: "sistema" },
    { id: "e5", label: "Emitir NF-e e documentos de transporte", raia: 0, col: 5, min: 1.5, freq: P, cargo: C.confExp, sis: [S.erp], modo: "sistema" },
    { id: "fim", tipo: "fim", label: "Volume pronto", raia: 0, col: 6 },
  ], [
    ...linha(["ini", "e1", "d1"]),
    ["d1", "e2", "Sim", "baixo"],
    ["d1", "e3", "Não"],
    ["e2", "e3"],
    ...linha(["e3", "e4", "e5", "fim"]),
  ]);
}

// ---------- 6. Expedição ----------
export function expedicao(): Cenario {
  const F = 240; // 12 carregamentos/dia
  return montar(["Expedição", "Qualidade"], [
    { id: "ini", tipo: "inicio", label: "Volumes embalados", raia: 0, col: 0 },
    { id: "x1", label: "Agrupar volumes por transportadora/rota", raia: 0, col: 1, min: 20, freq: F, cargo: C.confExp, sis: [S.planilha], modo: "manual" },
    { id: "x2", label: "Conferir volumes × romaneio/manifesto", raia: 0, col: 2, min: 25, freq: F, cargo: C.confExp, sis: [S.wms], modo: "hibrida" },
    { id: "d1", tipo: "decisao", label: "Falta ou avaria de volume?", raia: 0, col: 3 },
    { id: "x3", label: "Localizar volume ou reembalar", raia: 1, col: 4, min: 30, freq: 24, cargo: C.qualidade, sis: [S.wms], modo: "hibrida" },
    { id: "x4", label: "Carregar veículo", raia: 0, col: 4, min: 40, freq: F, cargo: C.empilhadeira, modo: "manual" },
    { id: "x5", label: "Registrar rastreio e saída no TMS/WMS", raia: 0, col: 5, min: 10, freq: F, cargo: C.confExp, sis: [S.tms, S.wms], modo: "hibrida" },
    { id: "x6", label: "Liberar caminhão (lacre e assinatura)", raia: 0, col: 6, min: 10, freq: F, cargo: C.supervisor, modo: "manual" },
    { id: "fim", tipo: "fim", label: "Caminhão liberado", raia: 0, col: 7 },
  ], [
    ...linha(["ini", "x1", "x2", "d1"]),
    ["d1", "x3", "Sim", "baixo"],
    ["d1", "x4", "Não"],
    ["x3", "x4"],
    ...linha(["x4", "x5", "x6", "fim"]),
  ]);
}

// ---------- 7. Inventário cíclico ----------
export function inventario(): { atual: Cenario; proposto: Cenario } {
  const raias = ["Inventário", "Estoque"];
  const D = 20; // um ciclo por dia útil
  const N = 1000; // 50 posições contadas/dia
  const ligs: Lig[] = [
    ...linha(["ini", "c1", "c2", "c3", "d1"]),
    ["d1", "c4", "Sim", "baixo"],
    ["d1", "c6", "Não"],
    ["c4", "c5"],
    ["c5", "c6"],
    ["c6", "fim"],
  ];
  const atual = montar(raias, [
    { id: "ini", tipo: "inicio", label: "Calendário de contagem (ABC)", raia: 0, col: 0 },
    { id: "c1", label: "Selecionar SKUs do dia pela curva ABC", raia: 0, col: 1, min: 30, freq: D, cargo: C.inventario, sis: [S.planilha, S.erp], modo: "manual" },
    { id: "c2", label: "Contar posição (contagem cega, papel)", raia: 1, col: 2, min: 4, freq: N, cargo: C.inventario, modo: "manual" },
    { id: "c3", label: "Lançar contagem no WMS", raia: 0, col: 3, min: 1.5, freq: N, cargo: C.inventario, sis: [S.wms], modo: "hibrida" },
    { id: "d1", tipo: "decisao", label: "Divergência acima da tolerância?", raia: 0, col: 4 },
    { id: "c4", label: "Investigar causa (entrada, movimentação, consumo ou ajuste)", raia: 1, col: 5, min: 30, freq: 60, cargo: C.inventario, sis: [S.wms], modo: "hibrida" },
    { id: "c5", label: "Ajustar estoque com motivo e aprovação", raia: 1, col: 6, min: 10, freq: 60, cargo: C.supervisor, sis: [S.wms, S.erp], modo: "hibrida" },
    { id: "c6", label: "Fechar ciclo e atualizar acurácia (IRA)", raia: 0, col: 7, min: 20, freq: D, cargo: C.inventario, sis: [S.planilha], modo: "manual" },
    { id: "fim", tipo: "fim", label: "Ciclo encerrado", raia: 0, col: 8 },
  ], ligs);
  const proposto = montar(raias, [
    { id: "ini", tipo: "inicio", label: "Calendário de contagem (ABC)", raia: 0, col: 0 },
    { id: "c1", label: "WMS gera tarefas de contagem por ABC", raia: 0, col: 1, min: 2, freq: D, cargo: C.inventario, sis: [S.wms], modo: "automatica" },
    { id: "c2", label: "Contar com coletor RF (contagem cega)", raia: 1, col: 2, min: 2.5, freq: N, cargo: C.inventario, sis: [S.rf, S.wms], modo: "sistema" },
    { id: "c3", label: "Comparar com saldo automaticamente", raia: 0, col: 3, min: 0, freq: N, cargo: null, sis: [S.wms], modo: "automatica" },
    { id: "d1", tipo: "decisao", label: "Divergência acima da tolerância?", raia: 0, col: 4 },
    { id: "c4", label: "Investigar causa (entrada, movimentação, consumo ou ajuste)", raia: 1, col: 5, min: 25, freq: 30, cargo: C.inventario, sis: [S.wms], modo: "hibrida" },
    { id: "c5", label: "Ajustar estoque com motivo e aprovação no WMS", raia: 1, col: 6, min: 5, freq: 30, cargo: C.supervisor, sis: [S.wms, S.erp], modo: "sistema" },
    { id: "c6", label: "Painel de acurácia (IRA) atualizado", raia: 0, col: 7, min: 5, freq: D, cargo: C.inventario, sis: [S.wms], modo: "automatica" },
    { id: "fim", tipo: "fim", label: "Ciclo encerrado", raia: 0, col: 8 },
  ], ligs);
  return { atual, proposto };
}

// ---------- 8. Devoluções (logística reversa) ----------
export function devolucoes(): Cenario {
  const F = 240; // ~3% dos pedidos
  return montar(["Recebimento", "Qualidade", "Estoque"], [
    { id: "ini", tipo: "inicio", label: "Devolução chega (RMA)", raia: 0, col: 0 },
    { id: "v1", label: "Receber e registrar a entrada com RMA", raia: 0, col: 1, min: 10, freq: F, cargo: C.confRec, sis: [S.erp], modo: "hibrida" },
    { id: "v2", label: "Identificar produto, pedido e motivo", raia: 0, col: 2, min: 8, freq: F, cargo: C.qualidade, sis: [S.erp, S.planilha], modo: "hibrida" },
    { id: "v3", label: "Inspecionar condição do produto", raia: 1, col: 3, min: 12, freq: F, cargo: C.qualidade, modo: "manual" },
    { id: "d1", tipo: "decisao", label: "Vendável?", raia: 1, col: 4 },
    { id: "v4", label: "Reestocar e reintegrar saldo no WMS", raia: 2, col: 5, min: 10, freq: 150, cargo: C.empilhadeira, sis: [S.wms], modo: "hibrida" },
    { id: "v5", label: "Definir disposição: quarentena, fornecedor ou sucata", raia: 1, col: 5, min: 15, freq: 90, cargo: C.qualidade, sis: [S.planilha], modo: "manual" },
    { id: "v6", label: "Segregar e registrar disposição no WMS", raia: 1, col: 6, min: 10, freq: 90, cargo: C.qualidade, sis: [S.wms], modo: "hibrida" },
    { id: "v7", label: "Emitir crédito/estorno ao cliente no ERP", raia: 0, col: 7, min: 6, freq: F, cargo: C.qualidade, sis: [S.erp], modo: "sistema" },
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

// ---------- 9. Agregador: ciclo do pedido ----------
function cicloPedido(ref: Record<string, string>): Cenario {
  return montar(["Entrada", "Estoque", "Saída"], [
    { id: "ini", tipo: "inicio", label: "Pedido de compra / venda", raia: 0, col: 0 },
    { id: "sp1", tipo: "subprocesso", label: "Recebimento", raia: 0, col: 1, ref: ref.recebimento },
    { id: "sp2", tipo: "subprocesso", label: "Armazenagem", raia: 1, col: 2, ref: ref.putaway },
    { id: "sp3", tipo: "subprocesso", label: "Reabastecimento", raia: 1, col: 3, ref: ref.reabastecimento },
    { id: "sp4", tipo: "subprocesso", label: "Separação", raia: 2, col: 4, ref: ref.separacao },
    { id: "sp5", tipo: "subprocesso", label: "Embalagem", raia: 2, col: 5, ref: ref.embalagem },
    { id: "sp6", tipo: "subprocesso", label: "Expedição", raia: 2, col: 6, ref: ref.expedicao },
    { id: "fim", tipo: "fim", label: "Pedido expedido", raia: 2, col: 7 },
  ], linha(["ini", "sp1", "sp2", "sp3", "sp4", "sp5", "sp6", "fim"]));
}

export const BASE = "Volumes hipotéticos de demonstração: armazém médio, 20 dias úteis/mês, 15 cargas/dia e 400 pedidos/dia; custos/hora com encargos CLT e benefícios (CAGED SP 2025/2026).";

export const PREMISSAS = {
  recebimento:
    "Boas práticas de armazenagem: primeira etapa de recebimento → armazenagem → separação → embalagem → expedição. Controle de recebimento certo na primeira vez: conferir NF/ASN × pedido de compra, quantidade, condição e lote antes de dar entrada; divergência vira exceção registrada, nunca ajuste silencioso.\nProposto: ASN eletrônico + coletor RF reduzem digitação e divergências (15% → 8%).\n" + BASE,
  putaway:
    "Boas práticas de armazenagem: armazenagem dirigida pelo WMS com confirmação do endereço (leitura do código) no ato, para manter a acurácia de localização. Endereço divergente/ocupado é tratado pela supervisão e volta à confirmação.\n" + BASE + " 8 paletes por carga.",
  reabastecimento:
    "Boas práticas de armazenagem: reabastecimento por ponto mínimo (mínimo/máximo) da reserva para a área de separação, antecipado à onda, para reduzir faltas na separação. Divergência na reserva dispara contagem pontual (ligação com o inventário cíclico).\n" + BASE,
  separacao:
    "Boas práticas de armazenagem: a separação é a atividade mais intensiva em mão de obra do armazém; boas práticas = liberação em ondas, sequência de endereços otimizada, confirmação por leitura de código e conferência por exceção.\nProposto: WMS + coletor RF; faltas na separação caem de 5% para 1,5% com reabastecimento por mínimo.\n" + BASE,
  embalagem:
    "Boas práticas de armazenagem: a embalagem confere item × pedido antes de fechar o volume, etiqueta conforme a transportadora e emite documentos (NF-e). Não conformidade volta à separação e é registrada para análise de causa.\n" + BASE,
  expedicao:
    "Boas práticas de expedição: expedição agrupa por transportadora/rota, confere volumes × manifesto antes de carregar e registra o rastreio no WMS/TMS; a liberação do veículo fecha a cadeia de custódia.\n" + BASE + " 12 carregamentos/dia.",
  inventario:
    "Boas práticas de inventário: inventário cíclico por curva ABC (A conta mais vezes) substitui o inventário geral. Divergência acima da tolerância exige análise de causa nas transações (entrada, movimentação, consumo e ajuste) e ajuste com motivo e aprovação; mede-se a acurácia (IRA).\n" + BASE + " 50 posições/dia.",
  devolucoes:
    "Boas práticas de logística reversa: entrada com RMA, identificação, inspeção e disposição (reestocar / quarentena / devolução ao fornecedor / sucata). Só reintegra ao saldo o que for vendável.\n" + BASE + " Devoluções ≈ 3% dos pedidos.",
  ciclo:
    "Visão agregada do ciclo do pedido: recebimento → armazenagem → reabastecimento → separação → embalagem → expedição. Cada bloco é um subprocesso; o custo deles entra aqui (o Proposto usa o Proposto de cada fluxo, quando existir). Inventário cíclico e devoluções correm em paralelo.\nObs.: a mensalidade de cada sistema é somada em cada subprocesso que o usa (regra do app).",
};

/**
 * Cria um cliente-modelo novo (ids novos a cada chamada), pronto para ser
 * adicionado à lista sem sobrescrever nada.
 */
export function criarClienteModeloArmazemReferencia(): Cliente {
  const agora = agoraISO();
  const ids = {
    recebimento: novoId("flx-receb-"),
    putaway: novoId("flx-putaway-"),
    reabastecimento: novoId("flx-reab-"),
    separacao: novoId("flx-picking-"),
    embalagem: novoId("flx-packing-"),
    expedicao: novoId("flx-exped-"),
    inventario: novoId("flx-invent-"),
    devolucoes: novoId("flx-devol-"),
    ciclo: novoId("flx-ciclo-"),
  };
  const fluxo = (id: string, nome: string, atual: Cenario, proposto: Cenario | null, premissas: string): Fluxo => ({
    id,
    nome,
    exemplo: true,
    atual,
    proposto,
    premissas,
    criadoEm: agora,
    atualizadoEm: agora,
  });
  const rec = recebimento();
  const sep = separacao();
  const inv = inventario();
  const ciclo = cicloPedido(ids);
  return {
    id: novoId("cli-modelo-armazem-ref-"),
    nome: NOME_MODELO_ARMAZEM_REFERENCIA,
    exemplo: true,
    origemModelo: "armazem",
    cargos: structuredClone(CARGOS).map((item) => ({ ...item, exemplo: true })),
    sistemas: structuredClone(SISTEMAS).map((item) => ({ ...item, exemplo: true })),
    recursos: structuredClone(RECURSOS).map((item) => ({ ...item, exemplo: true })),
    fluxos: [
      fluxo(ids.recebimento, "1. Recebimento", rec.atual, rec.proposto, PREMISSAS.recebimento),
      fluxo(ids.putaway, "2. Armazenagem", putaway(), null, PREMISSAS.putaway),
      fluxo(ids.reabastecimento, "3. Reabastecimento", reabastecimento(), null, PREMISSAS.reabastecimento),
      fluxo(ids.separacao, "4. Separação de pedidos", sep.atual, sep.proposto, PREMISSAS.separacao),
      fluxo(ids.embalagem, "5. Embalagem", embalagem(), null, PREMISSAS.embalagem),
      fluxo(ids.expedicao, "6. Expedição", expedicao(), null, PREMISSAS.expedicao),
      fluxo(ids.inventario, "7. Inventário cíclico", inv.atual, inv.proposto, PREMISSAS.inventario),
      fluxo(ids.devolucoes, "8. Devoluções (logística reversa)", devolucoes(), null, PREMISSAS.devolucoes),
      fluxo(ids.ciclo, "9. Ciclo do pedido no armazém", ciclo, structuredClone(ciclo), PREMISSAS.ciclo),
    ],
    criadoEm: agora,
    atualizadoEm: agora,
  };
}
