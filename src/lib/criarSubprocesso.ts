import { criarFluxo } from "./operacoes.ts";
import type { Cliente, NomeCenario } from "./tipos.ts";
/** Criação e vínculo na mesma atualização, permitindo um único undo. */
export function criarFluxoDoSubprocesso(cliente: Cliente, fluxoId: string, cenario: NomeCenario, noId: string): Cliente {
  const pai = cliente.fluxos.find((f) => f.id === fluxoId);
  const campo = cenario === "proposto" && pai?.proposto ? "proposto" : "atual";
  const no = pai?.[campo]?.nodes.find((n) => n.id === noId && n.type === "subprocesso");
  if (!no || no.data.fluxoRefId) return cliente;
  const generico = !no.data.label?.trim() || /^subprocesso$/i.test(no.data.label.trim());
  const filho = criarFluxo(generico && pai ? `Subprocesso de ${pai.nome}` : no.data.label);
  return { ...cliente, fluxos: [...cliente.fluxos.map((f) => f.id !== fluxoId ? f : { ...f, [campo]: { ...f[campo]!, nodes: f[campo]!.nodes.map((n) => n.id === noId ? { ...n, data: { ...n.data, fluxoRefId: filho.id } } : n) } }), filho] };
}
