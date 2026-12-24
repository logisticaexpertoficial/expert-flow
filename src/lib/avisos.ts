import { custoHoraEfetivo } from "./custos.ts";
import { INFO_ELEMENTO, tipoDoNo } from "./elementos.ts";
import { INFO_MODO } from "./modos.ts";
import type { Cenario, Cliente, EtapaNode } from "./tipos.ts";

// Validações leves do desenho. Nunca bloqueiam: viram avisos no painel do fluxo.

export type Aviso = { texto: string; elementoId?: string };

function nome(n: EtapaNode): string {
  return n.data.label?.trim() || INFO_ELEMENTO[tipoDoNo(n)].rotulo;
}

export function avisosDoCenario(cenario: Cenario, cliente: Pick<Cliente, "cargos">): Aviso[] {
  const avisos: Aviso[] = [];
  const elementos = cenario.nodes.filter((n) => tipoDoNo(n) !== "raia");
  if (elementos.length === 0) return avisos;

  const ids = new Set(cenario.nodes.map((n) => n.id));
  const ligacoes = cenario.edges.filter((e) => ids.has(e.source) && ids.has(e.target));
  // Índices por nó: um passe só (antes cada nó filtrava todas as ligações: O(n²) em fluxos grandes).
  const porOrigem = new Map<string, typeof ligacoes>();
  const porDestino = new Map<string, typeof ligacoes>();
  for (const e of ligacoes) {
    (porOrigem.get(e.source) ?? porOrigem.set(e.source, []).get(e.source)!).push(e);
    (porDestino.get(e.target) ?? porDestino.set(e.target, []).get(e.target)!).push(e);
  }
  const semLigacoes: typeof ligacoes = [];
  const saidas = (id: string) => porOrigem.get(id) ?? semLigacoes;
  const entradas = (id: string) => porDestino.get(id) ?? semLigacoes;
  const doTipo = (t: string) => elementos.filter((n) => tipoDoNo(n) === t);

  if (doTipo("inicio").length === 0) avisos.push({ texto: "O fluxo não tem Início." });
  if (doTipo("fim").length === 0) avisos.push({ texto: "O fluxo não tem Fim." });

  for (const n of elementos) {
    const tipo = tipoDoNo(n);
    const sai = saidas(n.id);
    const entra = entradas(n.id);
    if (tipo === "inicio" && sai.length === 0 && elementos.length > 1) {
      avisos.push({ texto: `"${nome(n)}" não leva a nenhum elemento.`, elementoId: n.id });
    } else if (tipo === "fim" && entra.length === 0 && elementos.length > 1) {
      avisos.push({ texto: `Nada chega ao "${nome(n)}".`, elementoId: n.id });
    } else if (tipo === "decisao") {
      if (sai.length < 2) avisos.push({ texto: `Decisão "${nome(n)}" tem ${sai.length} saída(s); o normal são 2 ou mais.`, elementoId: n.id });
      if (sai.some((e) => !e.data?.rotulo?.trim())) {
        avisos.push({ texto: `Decisão "${nome(n)}" tem saída sem rótulo (ex.: Sim/Não).`, elementoId: n.id });
      }
    } else if ((tipo === "etapa" || tipo === "subprocesso") && sai.length === 0 && entra.length === 0 && elementos.length > 1) {
      avisos.push({ texto: `"${nome(n)}" não está ligada a nada.`, elementoId: n.id });
    }

    if (tipo === "etapa") {
      const d = n.data;
      // Teste de 23/12: o modo que veio de uma sugestão do próprio app (sem mudança manual) é uma hipótese do Proposto,
      // com sistema ainda a escolher; não vira pendência.
      const modoDaSugestao = d.sugestaoAplicada?.depois?.modo !== undefined && d.sugestaoAplicada.depois.modo === d.modo;
      if ((d.modo === "sistema" || d.modo === "automatica") && d.sistemaIds.length === 0 && !modoDaSugestao) {
        avisos.push({ texto: `"${nome(n)}" é ${INFO_MODO[d.modo].rotulo}, mas não tem sistema marcado.`, elementoId: n.id });
      }
      if (d.tempoMinutos > 0 && custoHoraEfetivo(d, cliente.cargos).origem === "sem-custo") {
        avisos.push({ texto: `"${nome(n)}" não tem cargo nem custo/hora (pessoas contam R$ 0).`, elementoId: n.id });
      }
    }
  }
  return avisos;
}
