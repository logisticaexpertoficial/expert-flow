import { tipoDoNo } from "./elementos.ts";
import { novoId } from "./id.ts";
import type { Aresta, Cenario, EtapaNode } from "./tipos.ts";

// Copiar, colar e duplicar elementos do desenho (F5). Puro: não toca no store nem no DOM.
// Copia só o que está selecionado (fases/raias ficam de fora, pois são o "fundo" do desenho) e as
// ligações cujas duas pontas estão na seleção. Colar cria ids novos, desloca a cópia e a seleciona.

export const DESLOCAMENTO_COLAR = 40;

export type AreaTransferencia = {
  /** Cliente de origem: ao colar em outro cliente, cargos/sistemas/recursos (locais ao cliente) são desvinculados. */
  clienteId: string;
  nodes: EtapaNode[];
  edges: Aresta[];
  /** Quantas vezes já foi colada: cada colagem desloca um pouco mais, para não empilhar. */
  colagens: number;
};

export function copiarSelecao(cenario: Cenario, clienteId: string): AreaTransferencia | null {
  const nodes = cenario.nodes.filter((n) => n.selected && tipoDoNo(n) !== "raia");
  if (!nodes.length) return null;
  const ids = new Set(nodes.map((n) => n.id));
  const edges = cenario.edges.filter((e) => ids.has(e.source) && ids.has(e.target));
  return { clienteId, nodes: structuredClone(nodes), edges: structuredClone(edges), colagens: 0 };
}

export type ResultadoColar = { cenario: Cenario; idsNovos: string[]; area: AreaTransferencia };

export function colar(cenario: Cenario, area: AreaTransferencia, clienteDestinoId: string): ResultadoColar {
  const passo = DESLOCAMENTO_COLAR * (area.colagens + 1);
  const mesmoCliente = area.clienteId === clienteDestinoId;
  const mapa = new Map<string, string>();
  const novos: EtapaNode[] = area.nodes.map((n) => {
    const id = novoId("no-");
    mapa.set(n.id, id);
    const copia = structuredClone(n);
    copia.id = id;
    copia.selected = true;
    copia.position = { x: n.position.x + passo, y: n.position.y + passo };
    delete (copia as { dragging?: boolean }).dragging;
    // A sugestão aplicada guarda o "antes" do nó original: não vale para a cópia.
    copia.data.sugestaoAplicada = null;
    if (!mesmoCliente) {
      copia.data.cargoId = null;
      copia.data.envolvidosIds = [];
      copia.data.sistemaIds = [];
      copia.data.recursoIds = [];
      copia.data.fluxoRefId = null;
      delete (copia as { raiaCargoId?: unknown }).raiaCargoId;
      delete (copia as { raiaSistemaId?: unknown }).raiaSistemaId;
    }
    return copia;
  });
  const arestas: Aresta[] = area.edges.map((e) => ({
    ...structuredClone(e),
    id: novoId("lig-"),
    source: mapa.get(e.source)!,
    target: mapa.get(e.target)!,
    selected: false,
  }));
  return {
    cenario: {
      nodes: [...cenario.nodes.map((n) => (n.selected ? { ...n, selected: false } : n)), ...novos],
      edges: [...cenario.edges, ...arestas],
    },
    idsNovos: novos.map((n) => n.id),
    area: { ...area, colagens: area.colagens + 1 },
  };
}

/** Duplicar = copiar + colar no mesmo cenário, num único passo. */
export function duplicarSelecao(cenario: Cenario, clienteId: string): ResultadoColar | null {
  const area = copiarSelecao(cenario, clienteId);
  return area ? colar(cenario, area, clienteId) : null;
}

/** Atalho de edição do desenho: Ctrl/Cmd + C, V ou D (nunca em campo de texto, nunca com Shift/Alt). */
export function acaoDeEdicao(e: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  emCampoDeTexto: boolean;
}): "copiar" | "colar" | "duplicar" | null {
  if (e.emCampoDeTexto || e.shiftKey || e.altKey || !(e.ctrlKey || e.metaKey)) return null;
  const k = e.key.toLowerCase();
  if (k === "c") return "copiar";
  if (k === "v") return "colar";
  if (k === "d") return "duplicar";
  return null;
}

// Área de transferência do app (memória da aba): sobrevive à troca de fluxo, não vai para o sistema.
let area: AreaTransferencia | null = null;
export const lerAreaTransferencia = () => area;
export const guardarAreaTransferencia = (a: AreaTransferencia | null) => {
  area = a;
};
