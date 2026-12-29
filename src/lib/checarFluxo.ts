import { avisosDoCenario } from "./avisos.ts";
import { INFO_ELEMENTO, tipoDoNo } from "./elementos.ts";
import { t as tr } from "./i18n/index.ts";
import type { Cenario, Cliente, EtapaNode } from "./tipos.ts";

// "Checar fluxo" (F5): lista de problemas do desenho, do mais grave ao mais leve.
// Puro e sem efeitos: nunca altera o fluxo nem bloqueia nada. Reúne os avisos que o painel já dava
// e acrescenta checagens estruturais (alcance, ligações repetidas, dados de custo faltando).

export type Gravidade = "erro" | "atencao";
export type Problema = { gravidade: Gravidade; texto: string; elementoId?: string };

const nome = (n: EtapaNode) => n.data.label?.trim() || INFO_ELEMENTO[tipoDoNo(n)].rotulo;

function alcance(inicios: string[], vizinhos: Map<string, string[]>): Set<string> {
  const visto = new Set(inicios);
  const fila = [...inicios];
  while (fila.length) {
    const atual = fila.pop()!;
    for (const v of vizinhos.get(atual) ?? []) if (!visto.has(v)) { visto.add(v); fila.push(v); }
  }
  return visto;
}

/**
 * Agrupa um conjunto de elementos com o mesmo problema pelas suas "pontas": as que não têm vizinho do lado
 * `ladoRaiz` dentro do problema (ex.: o primeiro elemento sem entrada). Cada ponta leva os que vêm depois dela.
 */
function causasRaiz(conjunto: Set<string>, ladoRaiz: Map<string, string[]>, seguinte: Map<string, string[]>) {
  const cobertos = new Set<string>();
  const causas: { raiz: string; outros: number }[] = [];
  const cobrir = (raiz: string) => {
    const regiao = new Set([raiz]);
    const fila = [raiz];
    while (fila.length) for (const v of seguinte.get(fila.pop()!) ?? []) {
      if (conjunto.has(v) && !regiao.has(v) && !cobertos.has(v)) { regiao.add(v); fila.push(v); }
    }
    regiao.forEach((id) => cobertos.add(id));
    causas.push({ raiz, outros: regiao.size - 1 });
  };
  for (const id of conjunto) if (!(ladoRaiz.get(id) ?? []).some((v) => conjunto.has(v))) cobrir(id);
  // Ciclo sem ponta: cada elemento ainda não citado abre sua própria linha.
  for (const id of conjunto) if (!cobertos.has(id)) cobrir(id);
  return causas;
}

export function checarFluxo(cenario: Cenario, cliente: Pick<Cliente, "cargos" | "fluxos">): Problema[] {
  const elementos = cenario.nodes.filter((n) => tipoDoNo(n) !== "raia");
  if (!elementos.length) return [];
  const ids = new Set(elementos.map((n) => n.id));
  const porId = new Map(elementos.map((n) => [n.id, n]));
  const problemas: Problema[] = [];

  // 1) Avisos que o painel já dava.
  for (const a of avisosDoCenario(cenario, cliente)) problemas.push({ gravidade: "atencao", texto: a.texto, elementoId: a.elementoId });

  // 2) Ligações: para si mesma (erro) e repetidas.
  const vistas = new Set<string>();
  const adiante = new Map<string, string[]>();
  const atras = new Map<string, string[]>();
  const comLigacao = new Set<string>();
  for (const e of cenario.edges) {
    if (!ids.has(e.source) || !ids.has(e.target)) continue;
    comLigacao.add(e.source);
    comLigacao.add(e.target);
    if (e.source === e.target) {
      problemas.push({ gravidade: "erro", texto: tr("checar.siMesma", { nome: nome(porId.get(e.source)!) }), elementoId: e.source });
      continue;
    }
    const chave = `${e.source}>${e.target}>${e.sourceHandle ?? ""}>${e.targetHandle ?? ""}`;
    if (vistas.has(chave)) problemas.push({ gravidade: "atencao", texto: tr("checar.repetida", { de: nome(porId.get(e.source)!), para: nome(porId.get(e.target)!) }),elementoId: e.source });
    vistas.add(chave);
    (adiante.get(e.source) ?? adiante.set(e.source, []).get(e.source)!).push(e.target);
    (atras.get(e.target) ?? atras.set(e.target, []).get(e.target)!).push(e.source);
  }

  // 3) Alcance: o que não é alcançado pelo Início e o que não chega ao Fim.
  const inicios = elementos.filter((n) => tipoDoNo(n) === "inicio").map((n) => n.id);
  const fins = elementos.filter((n) => tipoDoNo(n) === "fim").map((n) => n.id);
  // Teste de 23/12: uma ligação faltando virava 10 linhas (uma por elemento depois dela). Agora cada causa raiz vira
  // uma linha só, no elemento onde o caminho parte, com a contagem do que ficou de fora.
  if (inicios.length) {
    const alcancados = alcance(inicios, adiante);
    const fora = new Set(elementos.filter((n) => !alcancados.has(n.id) && comLigacao.has(n.id)).map((n) => n.id));
    for (const { raiz, outros } of causasRaiz(fora, atras, adiante)) {
      problemas.push({ gravidade: "atencao", elementoId: raiz,
        texto: tr("checar.naoAlcancada", { nome: nome(porId.get(raiz)!), extra: outros ? (outros === 1 ? tr("checar.nemSeguinte") : tr("checar.nemSeguintes", { n: outros })) : "" }) });
    }
  }
  if (fins.length) {
    const chegam = alcance(fins, atras);
    const presos = new Set(elementos.filter((n) => !chegam.has(n.id) && comLigacao.has(n.id)).map((n) => n.id));
    for (const { raiz, outros } of causasRaiz(presos, adiante, atras)) {
      problemas.push({ gravidade: "atencao", elementoId: raiz,
        texto: tr("checar.semFim", { nome: nome(porId.get(raiz)!), extra: outros ? (outros === 1 ? tr("checar.nemAnterior") : tr("checar.nemAnteriores", { n: outros })) : "" }) });
    }
  }

  // 4) Pontas e dados de cada elemento.
  for (const n of elementos) {
    const tipo = tipoDoNo(n);
    if (tipo === "inicio" && (atras.get(n.id)?.length ?? 0) > 0) problemas.push({ gravidade: "atencao", texto: tr("checar.entradaNoInicio", { nome: nome(n) }), elementoId: n.id });
    if (tipo === "fim" && (adiante.get(n.id)?.length ?? 0) > 0) problemas.push({ gravidade: "atencao", texto: tr("checar.saidaNoFim", { nome: nome(n) }), elementoId: n.id });
    if (tipo === "subprocesso") {
      const ref = n.data.fluxoRefId;
      if (!ref) problemas.push({ gravidade: "atencao", texto: tr("checar.subSemFluxo", { nome: nome(n) }), elementoId: n.id });
      else if (!cliente.fluxos.some((f) => f.id === ref)) problemas.push({ gravidade: "erro", texto: tr("checar.subInexistente", { nome: nome(n) }), elementoId: n.id });
    }
    if (tipo === "etapa") {
      const d = n.data;
      if (!d.label?.trim()) problemas.push({ gravidade: "atencao", texto: tr("checar.semNome"), elementoId: n.id });
      if (!(d.tempoMinutos > 0) && d.modo !== "automatica") problemas.push({ gravidade: "atencao", texto: tr("checar.semTempo", { nome: nome(n) }), elementoId: n.id });
      if (!(d.frequenciaMensal > 0)) problemas.push({ gravidade: "atencao", texto: tr("checar.semFrequencia", { nome: nome(n) }), elementoId: n.id });
    }
  }

  // Sem repetir o mesmo texto para o mesmo elemento; erros primeiro (ordem estável no resto).
  const unicos = new Map<string, Problema>();
  for (const p of problemas) unicos.set(`${p.elementoId ?? ""}|${p.texto}`, unicos.get(`${p.elementoId ?? ""}|${p.texto}`) ?? p);
  return [...unicos.values()].sort((a, b) => (a.gravidade === b.gravidade ? 0 : a.gravidade === "erro" ? -1 : 1));
}
