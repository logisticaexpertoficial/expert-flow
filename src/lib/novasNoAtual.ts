import { tipoDoNo } from "./elementos.ts";
import { atribuirRaias } from "./raias.ts";
import type { Cenario, EtapaNode, Fluxo } from "./tipos.ts";

// O Proposto é uma cópia do Atual no momento em que foi criado. Uma atividade criada depois só no Atual
// parece "removida" no comparativo e infla a economia. Aqui ela é marcada, para o app perguntar o que fazer.

const temCusto = (n: EtapaNode) => tipoDoNo(n) === "etapa" || tipoDoNo(n) === "subprocesso";

function semMarca(n: EtapaNode): EtapaNode {
  if (!n.data.aposProposto) return n;
  const data = { ...n.data };
  delete data.aposProposto;
  return { ...n, data };
}

/** Marca as atividades e subprocessos que existem em `depois` e não existiam em `antes`. */
export function marcarNovas(antes: Cenario, depois: Cenario): Cenario {
  const existentes = new Set(antes.nodes.map((n) => n.id));
  if (depois.nodes.every((n) => existentes.has(n.id) || !temCusto(n))) return depois;
  return {
    ...depois,
    nodes: depois.nodes.map((n) => (existentes.has(n.id) || !temCusto(n) ? n : { ...n, data: { ...n.data, aposProposto: true as const } })),
  };
}

/** Atividades criadas no Atual depois do Proposto, ainda fora dele e sem decisão. */
export function novasSoNoAtual(fluxo: Pick<Fluxo, "atual" | "proposto">): EtapaNode[] {
  if (!fluxo.proposto) return [];
  const noProposto = new Set(fluxo.proposto.nodes.map((n) => n.id));
  return fluxo.atual.nodes.filter((n) => n.data.aposProposto && !noProposto.has(n.id));
}

/** Copia as novas (com os dados de agora) para o Proposto, com as ligações cujas duas pontas existem lá. */
export function incluirNovasNoProposto(fluxo: Fluxo): Fluxo {
  const novas = novasSoNoAtual(fluxo);
  if (!fluxo.proposto || !novas.length) return fluxo;
  const nodes = [...fluxo.proposto.nodes, ...novas.map((n) => ({ ...structuredClone(semMarca(n)), selected: false }))];
  const ids = new Set(nodes.map((n) => n.id));
  const idsNovas = new Set(novas.map((n) => n.id));
  const idsLigacoes = new Set(fluxo.proposto.edges.map((e) => e.id));
  const ligacoes = fluxo.atual.edges.filter(
    (e) => (idsNovas.has(e.source) || idsNovas.has(e.target)) && ids.has(e.source) && ids.has(e.target) && !idsLigacoes.has(e.id),
  );
  return {
    ...dispensarNovas(fluxo),
    proposto: atribuirRaias({ nodes, edges: [...fluxo.proposto.edges, ...structuredClone(ligacoes)] }),
  };
}

/** O consultor confirmou: as novas ficam só no Atual (contam mesmo como removidas). */
export function dispensarNovas(fluxo: Fluxo): Fluxo {
  return { ...fluxo, atual: limparMarcas(fluxo.atual) };
}

export function limparMarcas(c: Cenario): Cenario {
  return c.nodes.some((n) => n.data.aposProposto) ? { ...c, nodes: c.nodes.map(semMarca) } : c;
}
