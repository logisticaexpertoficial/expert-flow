import { agoraISO, novoId } from "./id.ts";
import { limparMarcas } from "./novasNoAtual.ts";
import type { Cenario, Cliente, EtapaNode, Fluxo } from "./tipos.ts";

// Operações puras sobre o modelo: recebem dados e devolvem cópias novas.

function clonar<T>(v: T): T {
  return structuredClone(v);
}

export function criarCliente(nome: string): Cliente {
  const agora = agoraISO();
  return { id: novoId("cli-"), nome, cargos: [], sistemas: [], recursos: [], fluxos: [], criadoEm: agora, atualizadoEm: agora };
}

export function criarFluxo(nome: string): Fluxo {
  const agora = agoraISO();
  return {
    id: novoId("flx-"),
    nome,
    atual: { nodes: [], edges: [] },
    proposto: null,
    premissas: "",
    criadoEm: agora,
    atualizadoEm: agora,
  };
}

/** Cópia independente do fluxo (Atual e Proposto). Os ids das etapas são mantidos: são locais ao fluxo. */
export function duplicarFluxo(fluxo: Fluxo, nome = `Cópia de ${fluxo.nome}`): Fluxo {
  const agora = agoraISO();
  return { ...clonar(fluxo), id: novoId("flx-"), nome, criadoEm: agora, atualizadoEm: agora };
}

/** Cria o cenário Proposto como cópia do Atual (mesmos ids de etapa, para o comparativo). */
export function criarProposto(fluxo: Fluxo): Fluxo {
  const atual = limparMarcas(fluxo.atual);
  return { ...fluxo, atual, proposto: clonar(atual), estadoProposto: "rascunho" };
}

/** Remove o cenário e seu estado juntos. */
export function removerProposto(fluxo: Fluxo): Fluxo {
  const copia = { ...fluxo, proposto: null };
  delete copia.estadoProposto;
  delete copia.investimentoUnico;
  return copia;
}

/** Cópia do cliente com ids novos de cliente e fluxos (cargos/sistemas mantêm ids, pois são locais). */
export function duplicarCliente(cliente: Cliente, nome = `Cópia de ${cliente.nome}`): Cliente {
  const copia = clonar(cliente);
  const ids = new Map(copia.fluxos.map(f => [f.id, novoId("flx-")]));
  const remapear = (c: Cenario): Cenario => ({ ...c, nodes: c.nodes.map(n => n.type === "subprocesso" ? { ...n, data: { ...n.data, fluxoRefId: ids.get(n.data.fluxoRefId ?? "") ?? n.data.fluxoRefId } } : n) });
  return {
    ...copia,
    id: novoId("cli-"),
    nome,
    fluxos: copia.fluxos.map((f) => ({ ...f, id: ids.get(f.id)!, atual: remapear(f.atual), proposto: f.proposto ? remapear(f.proposto) : null })),
    atualizadoEm: agoraISO(),
  };
}

/** Aplica `fn` em todas as etapas de todos os fluxos (Atual e Proposto) do cliente. */
function mapearEtapas(cliente: Cliente, fn: (n: EtapaNode) => EtapaNode): Cliente {
  const cen = (c: Cenario): Cenario => ({ ...c, nodes: c.nodes.map(fn) });
  return {
    ...cliente,
    fluxos: cliente.fluxos.map((f) => ({ ...f, atual: cen(f.atual), proposto: f.proposto ? cen(f.proposto) : null })),
  };
}

function todasEtapas(cliente: Cliente): EtapaNode[] {
  return cliente.fluxos.flatMap((f) => [...f.atual.nodes, ...(f.proposto?.nodes ?? [])]);
}

export function contarEtapasComCargo(cliente: Cliente, cargoId: string): number {
  return todasEtapas(cliente).filter((n) => n.data.cargoId === cargoId || n.data.envolvidosIds?.includes(cargoId)).length;
}

export function contarEtapasComSistema(cliente: Cliente, sistemaId: string): number {
  return todasEtapas(cliente).filter((n) => n.data.sistemaIds.includes(sistemaId)).length;
}

/**
 * Remove um cargo. As etapas que o usavam ficam sem cargo, mas com o custo/hora "congelado"
 * como valor manual — assim nenhum total muda sem o consultor perceber.
 */
export function removerCargo(cliente: Cliente, cargoId: string): Cliente {
  const cargo = cliente.cargos.find((c) => c.id === cargoId);
  if (!cargo) return cliente;
  const semCargo = mapearEtapas(cliente, (n) => {
    let data = n.data;
    // v0.5.10: também sai da lista de envolvidos (só informativa; nenhum custo muda).
    if (data.envolvidosIds?.includes(cargoId)) data = { ...data, envolvidosIds: data.envolvidosIds.filter((id) => id !== cargoId) };
    if (data.cargoId === cargoId) data = { ...data, cargoId: null, custoHoraManual: data.custoHoraManual ?? cargo.custoHora };
    return data === n.data ? n : { ...n, data };
  });
  return { ...semCargo, cargos: cliente.cargos.filter((c) => c.id !== cargoId) };
}

/** Remove um sistema do cadastro e desmarca-o de todas as etapas. */
export function removerSistema(cliente: Cliente, sistemaId: string): Cliente {
  const semSistema = mapearEtapas(cliente, (n) =>
    n.data.sistemaIds.includes(sistemaId)
      ? { ...n, data: { ...n.data, sistemaIds: n.data.sistemaIds.filter((id) => id !== sistemaId) } }
      : n,
  );
  return { ...semSistema, sistemas: cliente.sistemas.filter((s) => s.id !== sistemaId) };
}

/** Remove um recurso do cadastro e desmarca-o de todas as atividades (nada mais muda). */
export function removerRecurso(cliente: Cliente, recursoId: string): Cliente {
  const semRecurso = mapearEtapas(cliente, (n) =>
    n.data.recursoIds?.includes(recursoId)
      ? { ...n, data: { ...n.data, recursoIds: n.data.recursoIds.filter((id) => id !== recursoId) } }
      : n,
  );
  return { ...semRecurso, recursos: cliente.recursos.filter((r) => r.id !== recursoId) };
}
