import { custoHoraEfetivo } from "./custos.ts";
import { INFO_ELEMENTO, tipoDoNo } from "./elementos.ts";
import { t as tr } from "./i18n/index.ts";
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

  if (doTipo("inicio").length === 0) avisos.push({ texto: tr("aviso.semInicio") });
  if (doTipo("fim").length === 0) avisos.push({ texto: tr("aviso.semFim") });

  for (const n of elementos) {
    const tipo = tipoDoNo(n);
    const sai = saidas(n.id);
    const entra = entradas(n.id);
    if (tipo === "inicio" && sai.length === 0 && elementos.length > 1) {
      avisos.push({ texto: tr("aviso.naoLeva", { nome: nome(n) }), elementoId: n.id });
    } else if (tipo === "fim" && entra.length === 0 && elementos.length > 1) {
      avisos.push({ texto: tr("aviso.nadaChega", { nome: nome(n) }), elementoId: n.id });
    } else if (tipo === "decisao") {
      if (sai.length < 2) avisos.push({ texto: tr("aviso.decisaoSaidas", { nome: nome(n), n: sai.length }), elementoId: n.id });
      if (sai.some((e) => !e.data?.rotulo?.trim())) {
        avisos.push({ texto: tr("aviso.decisaoSemRotulo", { nome: nome(n) }), elementoId: n.id });
      }
    } else if ((tipo === "etapa" || tipo === "subprocesso") && sai.length === 0 && entra.length === 0 && elementos.length > 1) {
      avisos.push({ texto: tr("aviso.solta", { nome: nome(n) }), elementoId: n.id });
    }

    if (tipo === "etapa") {
      const d = n.data;
      // Teste de 23/12: o modo que veio de uma sugestão do próprio app (sem mudança manual) é uma hipótese do Proposto,
      // com sistema ainda a escolher; não vira pendência.
      const modoDaSugestao = d.sugestaoAplicada?.depois?.modo !== undefined && d.sugestaoAplicada.depois.modo === d.modo;
      if ((d.modo === "sistema" || d.modo === "automatica") && d.sistemaIds.length === 0 && !modoDaSugestao) {
        avisos.push({ texto: tr("aviso.semSistema", { nome: nome(n), modo: INFO_MODO[d.modo].rotulo }), elementoId: n.id });
      }
      if (d.tempoMinutos > 0 && custoHoraEfetivo(d, cliente.cargos).origem === "sem-custo") {
        avisos.push({ texto: tr("aviso.semCustoHora", { nome: nome(n) }), elementoId: n.id });
      }
    }
  }
  return avisos;
}
