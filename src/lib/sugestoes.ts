import { atividadesDoCenario, custoEtapa, situacaoCusto, type ContextoCusto } from "./custos.ts";
import { oportunidades } from "./oportunidades.ts";
import { semAcento } from "./rascunho.ts";
import { ORDEM_MODOS, rotuloModo } from "./modos.ts";
import { criarProposto } from "./operacoes.ts";
import type { EtapaNode, Fluxo, ModoExecucao } from "./tipos.ts";

// O Atual identifica oportunidades e o Proposto fornece a base para estimar a melhoria incremental.

export type RegraSugestao = {
  id: string;
  titulo: string;
  /** Por que / o que muda, em uma frase. */
  como: string;
  palavras: RegExp;
  fatorTempo: number;
  modo: ModoExecucao;
};

export const REGRAS_SUGESTAO: RegraSugestao[] = [
  {
    id: "notificacao",
    titulo: "Aviso automático",
    como: "Disparo automático (e-mail/WhatsApp) a partir do evento no sistema, sem redigir mensagem.",
    palavras: /\b(e-?mail|whats ?app|avis(ar|o)|comunicar|notificar|ligar|telefon)/,
    fatorTempo: 0.1,
    modo: "automatica",
  },
  {
    id: "digitacao",
    titulo: "Captura sem digitação",
    como: "Leitura de XML/código de barras ou integração no lugar de redigitar dados.",
    palavras: /\b(digit|lanc(ar|amento)|cadastr|redigit|transcrev|papel|formulario|anotar)/,
    fatorTempo: 0.3,
    modo: "sistema",
  },
  {
    id: "conferencia",
    titulo: "Conferência por leitura",
    como: "Conferência com coletor/scanner contra o documento, só exceções vão para análise.",
    palavras: /\b(confer|checar|verificar|contar|contagem|inspecion)/,
    fatorTempo: 0.4,
    modo: "sistema",
  },
  {
    id: "documento",
    titulo: "Documento eletrônico",
    como: "Etiqueta/romaneio/documento gerado e assinado no sistema, sem imprimir e arquivar.",
    palavras: /\b(imprim|impress|etiquet|romaneio|arquivar|assinar|carimb)/,
    fatorTempo: 0.2,
    modo: "sistema",
  },
  {
    id: "planilha",
    titulo: "Planilha → sistema",
    como: "Controle em planilha migrado para relatório/tela do sistema já existente.",
    palavras: /\b(planilha|excel|consolidar|relatorio|controle)/,
    fatorTempo: 0.5,
    modo: "sistema",
  },
  {
    id: "aprovacao",
    titulo: "Aprovação digital",
    como: "Aprovação por alçada no sistema/celular, com regra automática para casos simples.",
    palavras: /\b(aprov|autoriz|liberar|validar)/,
    fatorTempo: 0.5,
    modo: "hibrida",
  },
];

export const REGRA_PADRONIZAR: RegraSugestao = {
  id: "padronizar",
  titulo: "Padronizar com lista de verificação",
  como: "Roteiro padrão e modelo pronto para reduzir variação e retrabalho.",
  palavras: /$^/,
  fatorTempo: 0.8,
  modo: "hibrida",
};

export const REGRA_SUGESTOES =
  "A atividade do Atual indica a oportunidade. Se já houver Proposto, a estimativa usa o tempo, o volume e o cargo dessa versão. Atividades já automáticas ficam fora das novas sugestões. A economia estimada é de pessoas. Os vínculos com sistemas e equipamentos são mantidos.";

export const MAX_SUGESTOES = 6;

export type EstadoSugestao = "disponivel" | "aplicada" | "sem-alvo";

export type Sugestao = {
  id: string;
  regraId: string;
  noId: string;
  atividade: string;
  titulo: string;
  como: string;
  tempoAntes: number;
  tempoDepois: number;
  modoAntes: ModoExecucao;
  modoDepois: ModoExecucao;
  frequenciaMensal: number;
  custoHora: number;
  economiaMensal: number;
  estado: EstadoSugestao;
};

export type ResultadoSugestoes = {
  sugestoes: Sugestao[];
  /** Atividades manuais/híbridas do Atual sem dados de custo: não geram R$. */
  semDados: { id: string; nome: string; texto: string }[];
  /** Quantas sugestões foram descartadas porque a atividade não existe mais no Proposto. */
  semAlvo: number;
};

function regraDe(n: EtapaNode): RegraSugestao | null {
  const alvo = semAcento(n.data.label ?? "");
  return REGRAS_SUGESTAO.find((r) => r.palavras.test(alvo)) ?? null;
}

function arred(v: number, casas = 1): number {
  const f = 10 ** casas;
  return Math.round(v * f) / f;
}

export function sugestoesAutomacao(fluxo: Fluxo, ctx: ContextoCusto): ResultadoSugestoes {
  const ativs = atividadesDoCenario(fluxo.atual).filter(
    (n) => (n.type ?? "etapa") === "etapa" && (n.data.modo === "manual" || n.data.modo === "hibrida"),
  );
  const top = new Set(oportunidades(fluxo.atual, ctx).map((o) => o.id));
  const semDados: ResultadoSugestoes["semDados"] = [];
  const lista: Sugestao[] = [];
  const destinos = new Map(fluxo.proposto?.nodes.filter((n) => (n.type ?? "etapa") === "etapa").map((n) => [n.id, n]));
  let semAlvo = 0;
  for (const n of ativs) {
    const regra = regraDe(n) ?? (top.has(n.id) ? REGRA_PADRONIZAR : null);
    const destino = fluxo.proposto ? destinos.get(n.id) : n;
    const marca = destino?.data.sugestaoAplicada;
    const id = marca?.id ?? (regra ? `${regra.id}:${n.id}` : "");
    if (fluxo.proposto && !destino) {
      if (regra && situacaoCusto(custoEtapa(n, ctx)).estado === "completo") semAlvo++;
      continue;
    }
    if (!destino) continue;
    // A marca mantém a base do card e permite desfazer sugestões gravadas por versões anteriores.
    const antes = marca ? { ...destino.data, ...marca.antes } : destino.data;
    const c = custoEtapa({ ...destino, data: antes }, ctx);
    const sit = situacaoCusto(c);
    if (!marca && sit.estado !== "completo") {
      semDados.push({ id: n.id, nome: c.nome, texto: sit.texto });
      continue;
    }
    if (!marca && (!regra || c.modo === "automatica")) continue;
    const tempoDepois = marca ? destino.data.tempoMinutos ?? 0 : arred(c.tempoMinutos * regra!.fatorTempo);
    if (!marca && tempoDepois >= c.tempoMinutos) continue;
    const modoSugerido = regra?.modo ?? c.modo;
    const modoDepois = marca
      ? destino.data.modo ?? "manual"
      : ORDEM_MODOS[Math.max(ORDEM_MODOS.indexOf(c.modo), ORDEM_MODOS.indexOf(modoSugerido))];
    const depois = { ...destino.data, modo: modoDepois, tempoMinutos: tempoDepois };
    const custoDepois = custoEtapa({ ...destino, data: depois }, ctx);
    if (!marca && situacaoCusto(custoDepois).estado !== "completo") continue;
    lista.push({
      id,
      regraId: regra?.id ?? id.split(":")[0],
      noId: n.id,
      atividade: c.nome,
      titulo: marca?.titulo ?? regra!.titulo,
      como: regra?.como ?? "",
      tempoAntes: c.tempoMinutos,
      tempoDepois,
      modoAntes: c.modo,
      modoDepois,
      frequenciaMensal: c.frequenciaMensal,
      custoHora: c.custoHora,
      economiaMensal: arred(c.pessoasMensal - custoDepois.pessoasMensal, 2),
      estado: marca ? "aplicada" : "disponivel",
    });
  }
  lista.sort((a, b) => b.economiaMensal - a.economiaMensal || a.id.localeCompare(b.id));
  const vagas = Math.max(0, MAX_SUGESTOES - lista.filter((s) => s.estado === "aplicada").length);
  const disponiveis = lista.filter((s) => s.estado === "disponivel").slice(0, vagas);
  return { sugestoes: lista.filter((s) => s.estado === "aplicada" || disponiveis.includes(s)), semDados, semAlvo };
}

/** Aceita a sugestão no Proposto (cria o Proposto a partir do Atual se não houver). Idempotente. */
export function aplicarSugestao(fluxo: Fluxo, s: Pick<Sugestao, "id" | "noId" | "titulo" | "tempoDepois" | "modoDepois">): Fluxo {
  const base = fluxo.proposto ? fluxo : criarProposto(fluxo);
  const proposto = base.proposto!;
  const alvo = proposto.nodes.find((n) => n.id === s.noId && (n.type ?? "etapa") === "etapa");
  if (!alvo || alvo.data.sugestaoAplicada?.id === s.id) return base;
  if (alvo.data.modo === "automatica" || s.tempoDepois >= (alvo.data.tempoMinutos ?? 0)) return base;
  // Outra sugestão já aplicada no mesmo nó: o "antes" continua sendo o original.
  const depois = { tempoMinutos: s.tempoDepois, modo: s.modoDepois };
  const antes = alvo.data.sugestaoAplicada?.antes ?? { tempoMinutos: alvo.data.tempoMinutos, modo: alvo.data.modo };
  return {
    ...base,
    proposto: {
      ...proposto,
      nodes: proposto.nodes.map((n) =>
        n.id === s.noId
          ? { ...n, data: { ...n.data, ...depois, sugestaoAplicada: { id: s.id, titulo: s.titulo, antes, depois } } }
          : n,
      ),
    },
  };
}

export function sugestaoFoiAlteradaManualmente(fluxo: Fluxo, noId: string): boolean {
  const dados = fluxo.proposto?.nodes.find((n) => n.id === noId)?.data;
  const depois = dados?.sugestaoAplicada?.depois;
  if (!dados || !depois) return false;
  return (depois.tempoMinutos !== undefined && dados.tempoMinutos !== depois.tempoMinutos)
    || (depois.modo !== undefined && dados.modo !== depois.modo);
}

/** Desfaz a sugestão aplicada no nó do Proposto (volta tempo e modo de antes). */
export function desfazerSugestao(fluxo: Fluxo, noId: string): Fluxo {
  if (!fluxo.proposto) return fluxo;
  const alvo = fluxo.proposto.nodes.find((n) => n.id === noId);
  const marca = alvo?.data.sugestaoAplicada;
  if (!alvo || !marca) return fluxo;
  return {
    ...fluxo,
    proposto: {
      ...fluxo.proposto,
      nodes: fluxo.proposto.nodes.map((n) => {
        if (n.id !== noId) return n;
        const resto: Record<string, unknown> = { ...n.data };
        delete resto.sugestaoAplicada;
        return { ...n, data: { ...(resto as typeof n.data), tempoMinutos: marca.antes.tempoMinutos, modo: marca.antes.modo } };
      }),
    },
  };
}

export function totalAplicado(fluxo: Fluxo): number {
  return fluxo.proposto?.nodes.filter((n) => n.data.sugestaoAplicada).length ?? 0;
}

export function transicaoModo({ modoAntes, modoDepois }: Sugestao): string {
  return `${rotuloModo(modoAntes)} → ${rotuloModo(modoDepois)}`;
}
