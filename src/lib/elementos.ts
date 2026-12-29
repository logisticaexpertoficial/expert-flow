import { t, traduzir } from "./i18n/index.ts";
import { novoId } from "./id.ts";
import type { Aresta, Cenario, EtapaNode, TipoNo } from "./tipos.ts";

// Elementos do fluxograma (inspirados no BPMN, mas simples): Atividade é o padrão.
// Só Atividade e Subprocesso têm custo; Início, Fim, Decisão e Fase (nó interno "raia") não.

export type InfoElemento = {
  rotulo: string;
  descricao: string;
  /** Tamanho padrão no canvas (px). */
  largura: number;
  altura: number;
  temCusto: boolean;
};

// rotulo/descricao são getters: seguem o idioma ativo (pt-BR por padrão).
export const INFO_ELEMENTO: Record<TipoNo, InfoElemento> = {
  etapa: { get rotulo() { return t("elemento.etapa"); }, get descricao() { return t("elemento.etapa.descricao"); }, largura: 208, altura: 84, temCusto: true },
  inicio: { get rotulo() { return t("elemento.inicio"); }, get descricao() { return t("elemento.inicio.descricao"); }, largura: 56, altura: 56, temCusto: false },
  fim: { get rotulo() { return t("elemento.fim"); }, get descricao() { return t("elemento.fim.descricao"); }, largura: 56, altura: 56, temCusto: false },
  decisao: { get rotulo() { return t("elemento.decisao"); }, get descricao() { return t("elemento.decisao.descricao"); }, largura: 104, altura: 104, temCusto: false },
  subprocesso: { get rotulo() { return t("elemento.subprocesso"); }, get descricao() { return t("elemento.subprocesso.descricao"); }, largura: 208, altura: 84, temCusto: true },
  raia: { get rotulo() { return t("elemento.raia"); }, get descricao() { return t("elemento.raia.descricao"); }, largura: 1100, altura: 200, temCusto: false },
};

/** Nome padrão da fase: "Nova fase", depois "Nova fase 2", "Nova fase 3"… (`quantos` = fases que já existem). */
export function nomeNovaFase(quantos: number): string {
  return quantos > 0 ? `Nova fase ${quantos + 1}` : "Nova fase";
}

/**
 * Reteste de 23/12: nome que o app deu sozinho ("Atividade 7", "Decisão", "Nova fase 2"). Ao clicar no campo,
 * esse nome vem todo selecionado para digitar por cima, em vez de o texto novo grudar no fim ("Atividade 7Registrar").
 */
export function ehNomePadrao(label: string): boolean {
  return /^(Atividade \d+|Decisão|Subprocesso|Nova fase( \d+)?)$/.test(label.trim());
}

const TIPOS = Object.keys(INFO_ELEMENTO) as TipoNo[];

export function tipoDoNo(node: Pick<EtapaNode, "type">): TipoNo {
  return TIPOS.includes(node.type as TipoNo) ? (node.type as TipoNo) : "etapa";
}

/** Nome falado do elemento (leitor de tela): o tipo e o rótulo, sem repetir o tipo ("Atividade 1"). */
export function nomeDoElemento(node: Pick<EtapaNode, "type" | "data">): string {
  const tipo = INFO_ELEMENTO[tipoDoNo(node)].rotulo;
  const rotulo = node.data.label?.trim();
  if (!rotulo) return tipo;
  // O nome padrão gravado é sempre em pt-BR: não repetir o tipo traduzido na frente dele.
  const repete = [tipo, traduzir("pt-BR", `elemento.${tipoDoNo(node)}`)].some((nome) => rotulo === nome || rotulo.startsWith(`${nome} `));
  return repete ? rotulo : `${tipo} ${rotulo}`;
}

/** Nome acessível das conexões (o padrão do React Flow é em inglês e usa ids). Só exibição: não vai para os dados. */
export function nomeadorDeConexoes(nodes: readonly EtapaNode[]): (aresta: Pick<Aresta, "source" | "target">) => string {
  const nomes = new Map(nodes.map((n) => [n.id, nomeDoElemento(n)]));
  return (a) => t("conexao.nome", { de: nomes.get(a.source) ?? t("conexao.elemento"), para: nomes.get(a.target) ?? t("conexao.elemento") });
}

export function ehAtividade(node: Pick<EtapaNode, "type">): boolean {
  return tipoDoNo(node) === "etapa";
}

export function temCusto(node: Pick<EtapaNode, "type">): boolean {
  return INFO_ELEMENTO[tipoDoNo(node)].temCusto;
}

/** Tamanho do nó: o definido pelo usuário (raia redimensionada), o medido pelo React Flow ou o padrão. */
export function tamanhoNo(node: EtapaNode): { largura: number; altura: number } {
  const info = INFO_ELEMENTO[tipoDoNo(node)];
  const estilo = (node.style ?? {}) as { width?: unknown; height?: unknown };
  const num = (...vs: unknown[]) => {
    for (const v of vs) if (typeof v === "number" && Number.isFinite(v) && v > 0) return v;
    return null;
  };
  return {
    largura: num(estilo.width, node.width) ?? info.largura,
    altura: num(estilo.height, node.height) ?? info.altura,
  };
}

/** Cria um elemento novo com valores padrão sensatos. `posicao` é o canto superior esquerdo. */
export function criarElemento(
  tipo: TipoNo,
  posicao: { x: number; y: number },
  cenario: Cenario,
): EtapaNode {
  const base = { cargoId: null, custoHoraManual: null, sistemaIds: [], modo: "manual" as const, tempoMinutos: 0, frequenciaMensal: 0 };
  const quantos = cenario.nodes.filter((n) => tipoDoNo(n) === tipo).length;
  const id = novoId(tipo === "etapa" ? "etp-" : `${tipo}-`);
  switch (tipo) {
    case "etapa":
      return {
        id,
        type: "etapa",
        position: posicao,
        data: {
          ...base,
          label: `Atividade ${quantos + 1}`,
          // Zero representa dado pendente na completude existente.
          // O responsável é informado na atividade ou atribuído pela fase.
        },
      };
    case "raia": {
      const info = INFO_ELEMENTO.raia;
      return {
        id,
        type: "raia",
        position: posicao,
        style: { width: info.largura, height: info.altura },
        zIndex: -1,
        data: { ...base, label: nomeNovaFase(quantos), raiaTipo: "area", raiaRefId: null },
      };
    }
    case "subprocesso":
      return { id, type: tipo, position: posicao, data: { ...base, label: "Subprocesso", fluxoRefId: null } };
    default:
      // Nome padrão é dado gravado: sempre pt-BR, qualquer que seja o idioma da interface.
      return { id, type: tipo, position: posicao, data: { ...base, label: traduzir("pt-BR", `elemento.${tipo}`) } };
  }
}

export type NovaConexao = {
  source: string | null;
  target: string | null;
  sourceHandle?: string | null;
  targetHandle?: string | null;
};

export const HANDLE_ENTRADA_TOPO = "topo";
export const HANDLE_SAIDA_BAIXO = "baixo-s";
export const HANDLE_DECISAO_NAO = "baixo";

export function aceitaSaida(no: EtapaNode | undefined): boolean {
  return !!no && tipoDoNo(no) !== "fim" && tipoDoNo(no) !== "raia";
}

export function aceitaEntrada(no: EtapaNode | undefined): boolean {
  return !!no && tipoDoNo(no) !== "inicio" && tipoDoNo(no) !== "raia";
}

export type ConexaoValida = Required<Pick<Aresta, "source" | "target" | "sourceHandle" | "targetHandle">>;

/** Mesmas regras para criar e reconectar. Na reconexão, a própria aresta não conta como repetida. */
export function validarLigacao(cenario: Cenario, c: NovaConexao, excetoId?: string): ConexaoValida | null {
  const { source, target, sourceHandle = null, targetHandle = null } = c;
  if (!source || !target || source === target) return null;
  const origem = cenario.nodes.find((n) => n.id === source);
  if (!origem || !aceitaSaida(origem) || !aceitaEntrada(cenario.nodes.find((n) => n.id === target))) return null;
  const decisao = tipoDoNo(origem) === "decisao";
  if (sourceHandle !== null && sourceHandle !== (decisao ? HANDLE_DECISAO_NAO : HANDLE_SAIDA_BAIXO)) return null;
  if (targetHandle !== null && targetHandle !== HANDLE_ENTRADA_TOPO) return null;
  const repetida = cenario.edges.some(
    (e) => e.id !== excetoId && e.source === source && e.target === target &&
      (!decisao || (e.sourceHandle ?? null) === sourceHandle),
  );
  return repetida ? null : { source, target, sourceHandle, targetHandle };
}

/**
 * Cria a ligação entre dois elementos. Saídas de uma Decisão ganham rótulo automático:
 * o primeiro entre "Sim" e "Não" que ainda estiver livre (editável depois). Ligação de um nó para ele mesmo,
 * ou repetida, é ignorada (devolve null).
 */
export function novaLigacao(cenario: Cenario, c: NovaConexao): Aresta | null {
  const conexao = validarLigacao(cenario, c);
  if (!conexao) return null;
  const origem = cenario.nodes.find((n) => n.id === conexao.source);
  let rotulo = "";
  if (origem && tipoDoNo(origem) === "decisao") {
    const usados = new Set(cenario.edges.filter((e) => e.source === conexao.source)
      .map((e) => rotuloConector(e.data?.rotulo).tom));
    rotulo = !usados.has("sim") ? "Sim" : !usados.has("nao") ? "Não" : "";
  }
  return {
    id: novoId("lig-"),
    ...conexao,
    data: { rotulo, tipo: "normal" },
  };
}

export type TomRotulo = "sim" | "nao" | null;

const SIM = new Set(["sim", "s", "yes", "y", "true", "verdadeiro", "ok"]);
const NAO = new Set(["nao", "não", "n", "no", "false", "falso"]);

/**
 * Rótulo do conector para exibição: saídas de decisão viram "SIM"/"NÃO" (aceita
 * Sim/Não, True/False, Yes/No, S/N). Outros textos ficam como estão. Não altera o dado salvo.
 */
export function rotuloConector(rotulo: string | null | undefined): { texto: string; tom: TomRotulo } {
  const texto = (rotulo ?? "").trim();
  const chave = texto.toLowerCase();
  if (SIM.has(chave)) return { texto: t("conector.sim"), tom: "sim" };
  if (NAO.has(chave)) return { texto: t("conector.nao"), tom: "nao" };
  return { texto, tom: null };
}

/** v0.7.0 — Quantas atividades (caixas com custo) o cenário tem; início, fim, decisões e raias não contam. */
export function contarAtividades(c: Pick<Cenario, "nodes">): number {
  return c.nodes.filter((n) => tipoDoNo(n) === "etapa").length;
}
