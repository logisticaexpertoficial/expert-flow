import { INFO_ELEMENTO } from "./elementos.ts";
import { t as tr } from "./i18n/index.ts";
import { agoraISO, novoId } from "./id.ts";
import type { Aresta, Cargo, Cenario, EtapaNode, Fluxo, ModoExecucao, TipoNo } from "./tipos.ts";
import { passosDe, passosNosRamos, PREFIXO_RASCUNHO, semAcento, type Cadastro, type PassoLido, type RascunhoLido } from "./rascunhoLeitura.ts";

// ---------- desenho ----------
const X0 = 40;
const COLUNA = 250;
const Y_PRINCIPAL = 160;
const Y_RAMO = 360;

/** Cargo criado do texto que ainda espera o R$/h (some sozinho quando o valor é preenchido). */
export function cargoPendenteAtivo(c: Cargo): boolean {
  return c.pendente === true && !(c.custoHora > 0);
}

function passosDoRascunho(r: RascunhoLido): PassoLido[] {
  return passosDe(r.itens);
}

/** Cargos citados em [colchete] que o cadastro não tem: Pendentes (R$ 0, sem custo até preencher). Um por nome. */
export function cargosPendentes(r: RascunhoLido, cadastro: Cadastro): Cargo[] {
  const vistos = new Set(cadastro.cargos.map((c) => semAcento(c.nome)));
  const novos: Cargo[] = [];
  for (const p of passosDoRascunho(r)) {
    if (!p.cargoNovo || vistos.has(semAcento(p.cargoNovo))) continue;
    vistos.add(semAcento(p.cargoNovo));
    novos.push({ id: novoId("cargo-"), nome: p.cargoNovo, custoHora: 0, pendente: true });
  }
  return novos;
}

/**
 * Aplica a escolha do usuário na prévia: "[Conferente]" é o mesmo cargo que "Conferente Sênior" (id no mapa).
 * Devolve uma cópia (o rascunho lido não é alterado) sem o cargo novo nem o aviso de "parecido".
 */
export function aplicarEquivalencias(r: RascunhoLido, equivalencias: Record<string, string>): RascunhoLido {
  const troca = (p: PassoLido): PassoLido => {
    if (p.sub) return { ...p, sub: { ...p.sub, sim: p.sub.sim.map(troca), nao: p.sub.nao.map(troca) } };
    const id = p.cargoNovo ? equivalencias[p.cargoNovo] : undefined;
    if (!id) return p;
    const resto: Record<string, unknown> = { ...p };
    delete resto.cargoNovo;
    delete resto.parecidoCom;
    return { ...(resto as typeof p), cargoId: id };
  };
  const resolvidos = Object.keys(equivalencias);
  return {
    ...r,
    itens: r.itens.map((i) => (i.tipo === "passo" ? { ...i, passo: troca(i.passo) } : { ...i, sim: i.sim.map(troca), nao: i.nao.map(troca) })),
    avisos: r.avisos.filter((a) => !resolvidos.some((n) => a.startsWith(tr("leitura.cargoNovo", { novo: n })))),
  };
}

export type OpcoesCenario = {
  /** Frequência padrão quando o texto não diz (vezes/mês). null = deixa sem (custo incompleto). */
  frequenciaPadrao?: number | null;
  /** Deslocamento do desenho (para acrescentar abaixo de um cenário existente). */
  deslocamento?: { x: number; y: number };
};

export function rascunhoParaCenario(r: RascunhoLido, cadastro: Cadastro, opcoes: OpcoesCenario = {}): Cenario {
  const dx = opcoes.deslocamento?.x ?? 0;
  const dy = opcoes.deslocamento?.y ?? 0;
  const freqPadrao = opcoes.frequenciaPadrao === undefined ? null : opcoes.frequenciaPadrao;
  const lote = novoId("");
  let seq = 0;
  const nodes: EtapaNode[] = [];
  const edges: Aresta[] = [];
  const numeroParaId = new Map<number, string>();
  // "Pontas soltas": nós cuja saída ainda precisa de destino (com rótulo/handle, no caso das decisões).
  type Ponta = { id: string; rotulo: string; handle: string | null };
  const voltas: { de: Ponta; para: number }[] = [];
  const numeros = new Set(r.itens.map((i) => i.numero));
  /** O texto manda voltar a um passo que existe na linha principal. */
  const voltaValida = (p: PassoLido): boolean => p.voltaPara !== null && numeros.has(p.voltaPara);

  const posicao = (tipo: TipoNo, col: number, yCentro: number) => {
    const info = INFO_ELEMENTO[tipo];
    return { x: dx + X0 + col * COLUNA + (INFO_ELEMENTO.etapa.largura - info.largura) / 2, y: dy + yCentro - info.altura / 2 };
  };
  const base = { custoHoraManual: null, sistemaIds: [] as string[], modo: "manual" as ModoExecucao, tempoMinutos: 0, frequenciaMensal: 0, cargoId: null };
  const criar = (tipo: TipoNo, label: string, col: number, y: number, extra: Partial<EtapaNode["data"]> = {}) => {
    seq += 1;
    const id = `rasc-${lote}-${seq}`;
    nodes.push({ id, type: tipo, position: posicao(tipo, col, y), data: { ...base, label, ...extra } });
    return id;
  };
  const atividade = (p: PassoLido, col: number, y: number) => {
    const porNome = p.cargoNovo ? cadastro.cargos.find((c) => semAcento(c.nome) === semAcento(p.cargoNovo!))?.id ?? null : null;
    const cargoValido = p.cargoId && cadastro.cargos.some((c) => c.id === p.cargoId) ? p.cargoId : porNome;
    const id = criar("etapa", p.texto, col, y, {
      tempoMinutos: p.tempoMinutos ?? 0,
      frequenciaMensal: p.frequenciaMensal ?? freqPadrao ?? 0,
      // Sem cargo reconhecido não chutamos: fica sem custo/hora e aparece como incompleto.
      cargoId: cargoValido,
      custoHoraManual: null,
      sistemaIds: p.sistemaIds,
      modo: p.modo,
    });
    if (voltaValida(p)) voltas.push({ de: { id, rotulo: "", handle: null }, para: p.voltaPara! });
    return id;
  };
  const ligar = (source: string, target: string, rotulo = "", sourceHandle: string | null = null, retorno = false) =>
    edges.push({ id: `lig-${source}-${target}`, source, target, sourceHandle, targetHandle: null, data: { rotulo, tipo: retorno ? "retorno" : "normal" } });

  let col = 0;
  const ini = criar("inicio", r.inicio ?? "Início", col, Y_PRINCIPAL);
  let pontas: Ponta[] = [{ id: ini, rotulo: "", handle: null }];
  const ligarPontas = (alvo: string) => {
    for (const p of pontas) ligar(p.id, alvo, p.rotulo, p.handle);
  };

  for (const it of r.itens) {
    if (it.tipo === "passo" && it.passo.soVolta && voltaValida(it.passo)) {
      // Retorno solto na linha principal: liga de volta e o processo também segue para o próximo item.
      for (const p of pontas) voltas.push({ de: p, para: it.passo.voltaPara! });
      continue;
    }
    col += 1;
    if (it.tipo === "passo") {
      const id = atividade(it.passo, col, Y_PRINCIPAL);
      numeroParaId.set(it.numero, id);
      ligarPontas(id);
      pontas = [{ id, rotulo: "", handle: null }];
      continue;
    }
    const d = criar("decisao", it.pergunta, col, Y_PRINCIPAL);
    numeroParaId.set(it.numero, d);
    ligarPontas(d);
    const novas: typeof pontas = [];
    // SIM: abaixo (saída "baixo"); NÃO: segue na linha principal — como nos modelos.
    const salto = Y_RAMO - Y_PRINCIPAL;
    const ramoDe = (origem: string, passos: PassoLido[], c0: number, y: number, rotulo: string, handle: string | null): { pontas: Ponta[]; largura: number } => {
      if (!passos.length) return { pontas: [{ id: origem, rotulo, handle }], largura: 0 };
      let pts: Ponta[] = [{ id: origem, rotulo, handle }];
      let c = c0;
      for (const p of passos) {
        if (p.soVolta && voltaValida(p)) {
          // "Se der errado, volta ao passo 2": a própria saída retorna e o ramo termina aqui.
          for (const pt of pts) voltas.push({ de: pt, para: p.voltaPara! });
          pts = [];
          break;
        }
        const id = p.sub ? criar("decisao", p.sub.pergunta, c, y) : atividade(p, c, y);
        for (const pt of pts) ligar(pt.id, id, pt.rotulo, pt.handle);
        c += 1;
        if (p.sub) {
          // Sim da decisão aninhada: numa linha abaixo de tudo o que já existe (nunca em cima do Sim da principal).
          const sim = ramoDe(id, p.sub.sim, c, Math.max(y, Y_RAMO) + salto, "Sim", "baixo");
          const nao = ramoDe(id, p.sub.nao, c, y, "Não", null);
          pts = [...sim.pontas, ...nao.pontas];
          c += Math.max(sim.largura, nao.largura);
        } else if (voltaValida(p)) {
          // "Corrige e volta ao passo 2": a atividade só retorna; não segue também para a frente.
          pts = [];
          break;
        } else pts = [{ id, rotulo: "", handle: null }];
      }
      return { pontas: pts, largura: c - c0 };
    };
    const simR = ramoDe(d, it.sim, col + 1, Y_RAMO, "Sim", "baixo");
    const naoR = ramoDe(d, it.nao, col + 1, Y_PRINCIPAL, "Não", null);
    novas.push(...simR.pontas, ...naoR.pontas);
    const larguraSim = simR.largura;
    const larguraNao = naoR.largura;
    col += Math.max(larguraSim, larguraNao);
    // Os dois ramos voltam: sem saída para a frente, o próximo item ficaria solto. Liga a decisão a ele.
    pontas = novas.length ? novas : [{ id: d, rotulo: "", handle: null }];
  }
  col += 1;
  const fimId = criar("fim", r.fim ?? "Fim", col, Y_PRINCIPAL);
  ligarPontas(fimId);
  for (const v of voltas) {
    const alvo = numeroParaId.get(v.para);
    if (alvo && alvo !== v.de.id) ligar(v.de.id, alvo, v.de.rotulo, v.de.handle, true);
  }
  // Ligações repetidas (ex.: decisão sem ações ligando 2× ao mesmo destino) viram uma só por rótulo.
  const vistos = new Set<string>();
  const unicas = edges.filter((e) => {
    const k = `${e.source}|${e.target}|${e.sourceHandle ?? ""}`;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
  // Ids de ligação únicos mesmo quando há duas saídas para o mesmo destino.
  return { nodes, edges: unicas.map((e, i) => ({ ...e, id: `${e.id}-${i}` })) };
}

export type ResumoRascunho = { atividades: number; decisoes: number; ligacoes: number; comTempo: number; comFrequencia: number; comCargo: number; comSistema: number };

export function resumoRascunho(r: RascunhoLido, c: Cenario): ResumoRascunho {
  const passos = passosDe(r.itens);
  return {
    atividades: passos.length,
    decisoes: r.itens.filter((i) => i.tipo === "decisao").length + passosNosRamos(r.itens).filter((p) => p.sub).length,
    ligacoes: c.edges.length,
    comTempo: passos.filter((p) => p.tempoMinutos !== null).length,
    comFrequencia: passos.filter((p) => p.frequenciaMensal !== null).length,
    comCargo: passos.filter((p) => p.cargoId).length,
    comSistema: passos.filter((p) => p.sistemaIds.length).length,
  };
}

/** Fluxo novo com o rascunho no Atual (nome com prefixo [RASCUNHO]). */
export function fluxoDeRascunho(r: RascunhoLido, cadastro: Cadastro, opcoes: OpcoesCenario = {}): Fluxo {
  const agora = agoraISO();
  const nome = `${PREFIXO_RASCUNHO} ${r.titulo ?? "Fluxo a partir de texto"}`;
  return {
    id: novoId("flx-"),
    nome,
    atual: rascunhoParaCenario(r, cadastro, opcoes),
    proposto: null,
    premissas: "Rascunho gerado a partir de texto. Revise tempos, frequências, cargos e sistemas.",
    criadoEm: agora,
    atualizadoEm: agora,
  };
}

/** Acrescenta o rascunho abaixo do conteúdo existente do cenário (nada é apagado). */
export function acrescentarAoCenario(cenario: Cenario, r: RascunhoLido, cadastro: Cadastro, opcoes: OpcoesCenario = {}): Cenario {
  const baixo = cenario.nodes.length
    ? Math.max(...cenario.nodes.map((n) => n.position.y + ((n.style as { height?: number } | undefined)?.height ?? INFO_ELEMENTO.etapa.altura)))
    : 0;
  const esquerda = cenario.nodes.length ? Math.min(...cenario.nodes.map((n) => n.position.x)) : 0;
  const novo = rascunhoParaCenario(r, cadastro, { ...opcoes, deslocamento: { x: esquerda, y: cenario.nodes.length ? baixo + 80 - 60 : 0 } });
  return { nodes: [...cenario.nodes, ...novo.nodes], edges: [...cenario.edges, ...novo.edges] };
}
