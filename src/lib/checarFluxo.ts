import { avisosDoCenario } from "./avisos.ts";
import { INFO_ELEMENTO, tipoDoNo } from "./elementos.ts";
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
      problemas.push({ gravidade: "erro", texto: `"${nome(porId.get(e.source)!)}" está ligada a si mesma.`, elementoId: e.source });
      continue;
    }
    const chave = `${e.source}>${e.target}>${e.sourceHandle ?? ""}>${e.targetHandle ?? ""}`;
    if (vistas.has(chave)) problemas.push({ gravidade: "atencao", texto: `Há ligação repetida entre "${nome(porId.get(e.source)!)}" e "${nome(porId.get(e.target)!)}".`, elementoId: e.source });
    vistas.add(chave);
    (adiante.get(e.source) ?? adiante.set(e.source, []).get(e.source)!).push(e.target);
    (atras.get(e.target) ?? atras.set(e.target, []).get(e.target)!).push(e.source);
  }

  // 3) Alcance: o que não é alcançado pelo Início e o que não chega ao Fim.
  const inicios = elementos.filter((n) => tipoDoNo(n) === "inicio").map((n) => n.id);
  const fins = elementos.filter((n) => tipoDoNo(n) === "fim").map((n) => n.id);
  if (inicios.length) {
    const alcancados = alcance(inicios, adiante);
    for (const n of elementos) {
      // Sem nenhuma ligação, o aviso "não está ligada a nada" já cobre.
      if (!alcancados.has(n.id) && comLigacao.has(n.id)) problemas.push({ gravidade: "atencao", texto: `"${nome(n)}" não é alcançada a partir do Início.`, elementoId: n.id });
    }
  }
  if (fins.length) {
    const chegam = alcance(fins, atras);
    for (const n of elementos) {
      if (!chegam.has(n.id) && comLigacao.has(n.id)) problemas.push({ gravidade: "atencao", texto: `De "${nome(n)}" não há caminho até um Fim.`, elementoId: n.id });
    }
  }

  // 4) Pontas e dados de cada elemento.
  for (const n of elementos) {
    const tipo = tipoDoNo(n);
    if (tipo === "inicio" && (atras.get(n.id)?.length ?? 0) > 0) problemas.push({ gravidade: "atencao", texto: `Algo chega ao Início "${nome(n)}": o Início não deveria ter entrada.`, elementoId: n.id });
    if (tipo === "fim" && (adiante.get(n.id)?.length ?? 0) > 0) problemas.push({ gravidade: "atencao", texto: `O Fim "${nome(n)}" tem saída: o Fim não deveria levar a nada.`, elementoId: n.id });
    if (tipo === "subprocesso") {
      const ref = n.data.fluxoRefId;
      if (!ref) problemas.push({ gravidade: "atencao", texto: `O subprocesso "${nome(n)}" não aponta para nenhum fluxo.`, elementoId: n.id });
      else if (!cliente.fluxos.some((f) => f.id === ref)) problemas.push({ gravidade: "erro", texto: `O subprocesso "${nome(n)}" aponta para um fluxo que não existe mais.`, elementoId: n.id });
    }
    if (tipo === "etapa") {
      const d = n.data;
      if (!d.label?.trim()) problemas.push({ gravidade: "atencao", texto: "Há uma atividade sem nome.", elementoId: n.id });
      if (!(d.tempoMinutos > 0) && d.modo !== "automatica") problemas.push({ gravidade: "atencao", texto: `"${nome(n)}" não tem tempo de pessoa.`, elementoId: n.id });
      if (!(d.frequenciaMensal > 0)) problemas.push({ gravidade: "atencao", texto: `"${nome(n)}" não tem frequência mensal: não entra no custo.`, elementoId: n.id });
    }
  }

  // Sem repetir o mesmo texto para o mesmo elemento; erros primeiro (ordem estável no resto).
  const unicos = new Map<string, Problema>();
  for (const p of problemas) unicos.set(`${p.elementoId ?? ""}|${p.texto}`, unicos.get(`${p.elementoId ?? ""}|${p.texto}`) ?? p);
  return [...unicos.values()].sort((a, b) => (a.gravidade === b.gravidade ? 0 : a.gravidade === "erro" ? -1 : 1));
}
