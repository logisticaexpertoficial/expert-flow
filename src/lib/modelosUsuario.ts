import { criarPacote } from "./compartilhar.ts";
import { agoraISO, novoId } from "./id.ts";
import { clientesParaVersaoAtual, limparNomeExemplo, removerSelosExemplo } from "./migracao.ts";
import { mesclarTipos, tiposDoCliente } from "./recursos.ts";
import type { Cenario, Cliente } from "./tipos.ts";
import { VERSAO_DADOS } from "./tipos.ts";

// F3 — "Salvar como modelo": o consultor guarda um fluxo seu (com subprocessos, cargos e sistemas usados)
// como modelo reutilizável. Fica no IndexedDB deste navegador (chave própria) e aparece em "Modelos".
// Usar o modelo cria cópias com ids novos de fluxo — o original e o cliente de destino nunca são sobrescritos.

export type ModeloUsuario = {
  id: string;
  nome: string;
  criadoEm: string;
  versao: number;
  fluxoId: string;
  /** Cliente reduzido: só o fluxo, os subprocessos e os cargos/sistemas usados (como no compartilhamento). */
  cliente: Cliente;
};

export function criarModeloUsuario(cliente: Cliente, fluxoId: string, nome: string): ModeloUsuario {
  const p = criarPacote(cliente, fluxoId);
  return { id: novoId("mdu-"), nome: limparNomeExemplo(nome.trim()) || "Meu modelo", criadoEm: agoraISO(), versao: VERSAO_DADOS, fluxoId, cliente: p.cliente };
}

/** Valida a lista lida do IndexedDB; descarta itens corrompidos em vez de falhar tudo. */
export function lerModelosUsuario(bruto: unknown): ModeloUsuario[] {
  if (!Array.isArray(bruto)) return [];
  const ok: ModeloUsuario[] = [];
  for (const m of bruto as Partial<ModeloUsuario>[]) {
    if (!m || typeof m !== "object" || typeof m.id !== "string" || typeof m.nome !== "string") continue;
    const r = clientesParaVersaoAtual(m.versao, [m.cliente]);
    if (!r.ok) continue;
    const cliente = r.valor[0];
    if (!cliente.fluxos.some((f) => f.id === m.fluxoId)) continue;
    ok.push({ id: m.id, nome: limparNomeExemplo(m.nome), criadoEm: m.criadoEm ?? agoraISO(), versao: VERSAO_DADOS, fluxoId: m.fluxoId!, cliente });
  }
  return ok;
}

function copiarFluxos(m: ModeloUsuario) {
  const copia = structuredClone(m.cliente);
  const ids = new Map(copia.fluxos.map((f) => [f.id, novoId("flx-")]));
  const remapear = (c: Cenario): Cenario => ({
    ...c,
    nodes: c.nodes.map((n) =>
      n.type === "subprocesso" && n.data.fluxoRefId ? { ...n, data: { ...n.data, fluxoRefId: ids.get(n.data.fluxoRefId) ?? n.data.fluxoRefId } } : n,
    ),
  });
  const agora = agoraISO();
  const fluxos = copia.fluxos.map((f) => ({
    ...f,
    id: ids.get(f.id)!,
    atual: remapear(f.atual),
    proposto: f.proposto ? remapear(f.proposto) : null,
    criadoEm: agora,
    atualizadoEm: agora,
  }));
  return { copia, fluxos, fluxoId: ids.get(m.fluxoId)! };
}

/** Acrescenta o modelo ao cliente: fluxos com ids novos; cargos/sistemas só entram se o id ainda não existe. */
export function usarModeloNoCliente(cliente: Cliente, m: ModeloUsuario): { cliente: Cliente; fluxoId: string } {
  const { copia, fluxos, fluxoId } = copiarFluxos(m);
  const cargos = new Set(cliente.cargos.map((c) => c.id));
  const sistemas = new Set(cliente.sistemas.map((s) => s.id));
  const recursos = new Set(cliente.recursos.map((r) => r.id));
  return {
    cliente: {
      ...cliente,
      cargos: [...cliente.cargos, ...copia.cargos.filter((c) => !cargos.has(c.id))],
      sistemas: [...cliente.sistemas, ...copia.sistemas.filter((s) => !sistemas.has(s.id))],
      recursos: [...cliente.recursos, ...(copia.recursos ?? []).filter((r) => !recursos.has(r.id))],
      // v0.5.9: tipos personalizados usados pelos recursos do modelo vêm junto (os do cliente valem).
      ...(copia.tiposRecurso?.length
        ? (() => {
            const usados = new Set((copia.recursos ?? []).filter((r) => !recursos.has(r.id)).map((r) => r.tipo));
            const base = tiposDoCliente(cliente);
            const juntos = mesclarTipos(base, copia.tiposRecurso, usados);
            return juntos === base ? {} : { tiposRecurso: juntos };
          })()
        : {}),
      fluxos: [...cliente.fluxos, ...fluxos],
      atualizadoEm: agoraISO(),
    },
    fluxoId,
  };
}

/** Cliente novo a partir do modelo. */
export function clienteDeModeloUsuario(m: ModeloUsuario): Cliente {
  const { copia, fluxos } = copiarFluxos(m);
  const agora = agoraISO();
  return removerSelosExemplo({ ...copia, id: novoId("cli-"), nome: m.nome, origemModelo: `usuario:${m.id}`, fluxos, criadoEm: agora, atualizadoEm: agora });
}

export function resumoModeloUsuario(m: ModeloUsuario): { fluxos: number; atividades: number; temProposto: boolean } {
  const f = m.cliente.fluxos.find((x) => x.id === m.fluxoId)!;
  return {
    fluxos: m.cliente.fluxos.length,
    // Conta as atividades do fluxo e dos subprocessos (um "ciclo" pode ter só subprocessos no nível de cima).
    atividades: m.cliente.fluxos.reduce((t, x) => t + x.atual.nodes.filter((n) => (n.type ?? "etapa") === "etapa").length, 0),
    temProposto: !!f.proposto,
  };
}
