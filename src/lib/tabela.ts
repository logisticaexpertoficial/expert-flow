import { compararCenarios, type StatusEtapa } from "./comparativo.ts";
import { atividadesDoCenario, custoEtapa, resumoCenario, situacaoCusto, type ContextoCusto, type SituacaoCusto } from "./custos.ts";
import { tipoDoNo } from "./elementos.ts";
import { atribuirRaias } from "./raias.ts";
import { INFO_TIPO_ATIVIDADE, tipoAtividadeEfetivo } from "./tipoAtividade.ts";
import type { Cenario, EtapaData, Fluxo, ModoExecucao, NomeCenario, TipoAtividade } from "./tipos.ts";

// Visão tabela do fluxo aberto: uma linha por atividade, com filtros e ordenação.

export type LinhaTabela = {
  id: string;
  nome: string;
  modo: ModoExecucao;
  tipo: TipoAtividade;
  cargoId: string | null;
  cargoNome: string | null;
  sistemas: string;
  horasMes: number;
  mensal: number;
  situacao: SituacaoCusto;
  /** Economia Atual → Proposto em R$/mês (positivo = economia). null sem Proposto. */
  gap: number | null;
  statusGap: StatusEtapa | null;
};

export function linhasTabela(fluxo: Fluxo, aberto: NomeCenario, ctx: ContextoCusto): LinhaTabela[] {
  const cenario = aberto === "proposto" && fluxo.proposto ? fluxo.proposto : fluxo.atual;
  const comp = fluxo.proposto ? compararCenarios(fluxo.atual, fluxo.proposto, ctx) : null;
  const dif = new Map(comp?.etapas.map((e) => [e.id, e]) ?? []);
  return atividadesDoCenario(cenario).map((n) => {
    const c = custoEtapa(n, ctx);
    const d = dif.get(n.id);
    return {
      id: n.id,
      nome: c.nome,
      modo: c.modo,
      tipo: tipoAtividadeEfetivo(n.data).tipo,
      cargoId: n.data.cargoId ?? null,
      cargoNome: c.cargoNome,
      sistemas: c.sistemas.map((s) => s.nome).join(", "),
      horasMes: c.horasMes,
      mensal: c.mensal,
      situacao: situacaoCusto(c),
      gap: d ? d.economiaMensal : null,
      statusGap: d ? d.status : null,
    };
  });
}

/** Linha de subprocesso na tabela: rollup do fluxo apontado (pessoas + uso + mensalidades dele). */
export type LinhaSubprocesso = {
  /** Nó Subprocesso no cenário (selecionar no canvas). */
  id: string;
  fluxoId: string;
  nome: string;
  horasMes: number;
  mensal: number;
  /** Atividades incompletas na árvore do subprocesso (total subestimado). */
  incompletas: number;
  /** Economia Atual → Proposto do rollup (positivo = economia); null sem Proposto ou se o nó não existe no outro cenário. */
  gap: number | null;
};

export function subprocessosTabela(fluxo: Fluxo, aberto: NomeCenario, ctx: ContextoCusto): LinhaSubprocesso[] {
  const modo = aberto === "proposto" && fluxo.proposto ? "proposto" : "atual";
  const cenario = modo === "proposto" ? fluxo.proposto! : fluxo.atual;
  const r = resumoCenario(cenario, ctx, undefined, modo);
  const ra = fluxo.proposto ? resumoCenario(fluxo.atual, ctx, undefined, "atual") : null;
  const rp = fluxo.proposto ? resumoCenario(fluxo.proposto, ctx, undefined, "proposto") : null;
  const total = (x: typeof r | null, id: string) => x?.subprocessos.find((p) => p.id === id)?.totalMensal ?? 0;
  return r.subprocessos
    .filter((p) => p.noIds.length > 0)
    .map((p) => {
      return {
        id: p.noIds[0],
        fluxoId: p.id,
        nome: p.nome,
        horasMes: p.horasMes,
        mensal: p.totalMensal,
        incompletas: p.incompletas,
        gap: ra && rp ? total(ra, p.id) - total(rp, p.id) : null,
      };
    })
    .sort((a, b) => b.mensal - a.mensal);
}

/** "" = qualquer; SEM_CARGO = atividades sem cargo. */
export const SEM_CARGO = "__sem-cargo__";

export type FiltroTabela = {
  modo: ModoExecucao | "";
  cargoId: string;
  texto: string;
  soGap: boolean;
  soIncompletas: boolean;
};

export const FILTRO_VAZIO: FiltroTabela = { modo: "", cargoId: "", texto: "", soGap: false, soIncompletas: false };

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function temGap(l: Pick<LinhaTabela, "gap" | "statusGap">): boolean {
  return l.statusGap !== null && (l.statusGap !== "igual" || Math.abs(l.gap ?? 0) >= 0.005);
}

export function filtrarLinhas(linhas: LinhaTabela[], f: FiltroTabela): LinhaTabela[] {
  const texto = normalizar(f.texto);
  return linhas.filter(
    (l) =>
      (!f.modo || l.modo === f.modo) &&
      (!f.cargoId || (f.cargoId === SEM_CARGO ? !l.cargoId : l.cargoId === f.cargoId)) &&
      (!texto || normalizar(`${l.nome} ${l.cargoNome ?? ""} ${l.sistemas}`).includes(texto)) &&
      (!f.soGap || temGap(l)) &&
      (!f.soIncompletas || l.situacao.estado !== "completo"),
  );
}

export type ColunaTabela = "nome" | "tipo" | "modo" | "cargo" | "sistema" | "horas" | "mensal" | "gap";
export type Direcao = "asc" | "desc";

const CHAVE: Record<ColunaTabela, (l: LinhaTabela) => string | number> = {
  nome: (l) => normalizar(l.nome),
  tipo: (l) => normalizar(INFO_TIPO_ATIVIDADE[l.tipo].rotulo),
  modo: (l) => l.modo,
  cargo: (l) => normalizar(l.cargoNome ?? "~"),
  sistema: (l) => normalizar(l.sistemas || "~"),
  horas: (l) => l.horasMes,
  mensal: (l) => l.mensal,
  gap: (l) => l.gap ?? Number.NEGATIVE_INFINITY,
};

/** Ordenação estável: empates mantêm a ordem do desenho. */
export function ordenarLinhas(linhas: LinhaTabela[], coluna: ColunaTabela, dir: Direcao): LinhaTabela[] {
  const k = CHAVE[coluna];
  const sinal = dir === "asc" ? 1 : -1;
  return linhas
    .map((l, i) => [l, i] as const)
    .sort(([a, i], [b, j]) => {
      const x = k(a), y = k(b);
      const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "pt-BR");
      return c * sinal || i - j;
    })
    .map(([l]) => l);
}

/** Vazio significa manter; null em cargoId remove explicitamente o responsável. */
export type PatchAtividades = {
  cargoId?: string | null;
  tempoMinutos?: number | "" | null;
  frequenciaMensal?: number | "" | null;
};

export function patchAtividadesDefinido(patch: PatchAtividades): Partial<EtapaData> {
  const out: Partial<EtapaData> = {};
  if (patch.cargoId === null || (typeof patch.cargoId === "string" && patch.cargoId.trim())) out.cargoId = patch.cargoId;
  for (const campo of ["tempoMinutos", "frequenciaMensal"] as const) {
    const valor = patch[campo];
    if (typeof valor === "number" && Number.isFinite(valor) && valor >= 0) out[campo] = valor;
  }
  return out;
}

export function aplicarPatchAtividades(cenario: Cenario, ids: readonly string[], patch: PatchAtividades): Cenario {
  const dados = patchAtividadesDefinido(patch);
  const alvos = new Set(ids);
  let mudou = false;
  const nodes = cenario.nodes.map((n) => {
    if (tipoDoNo(n) !== "etapa" || !alvos.has(n.id) ||
      !Object.keys(dados).some((k) => n.data[k as keyof EtapaData] !== dados[k as keyof EtapaData])) return n;
    mudou = true;
    return { ...n, data: { ...n.data, ...dados } };
  });
  return mudou ? { ...cenario, nodes } : cenario;
}

/** Usa a mesma atribuição geométrica de fases do editor, sem gravar efeitos de vínculos. */
export function loteDemaisDaFase(cenario: Cenario, origemId: string): { ids: string[]; patch: PatchAtividades } {
  const origem = cenario.nodes.find((n) => n.id === origemId && tipoDoNo(n) === "etapa");
  const atribuida = atribuirRaias(cenario);
  const faseId = atribuida.nodes.find((n) => n.id === origemId)?.raiaId;
  if (!origem || !faseId) return { ids: [], patch: {} };
  // Só copia o que o usuário preencheu: 0/vazio = não preenchido (nunca inventa nem zera as demais).
  const preenchido = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : undefined);
  const patch: PatchAtividades = patchAtividadesDefinido({
    cargoId: origem.data.cargoId || undefined,
    tempoMinutos: preenchido(origem.data.tempoMinutos),
    frequenciaMensal: preenchido(origem.data.frequenciaMensal),
  });
  return {
    ids: atribuida.nodes.filter((n) => tipoDoNo(n) === "etapa" && n.id !== origemId && n.raiaId === faseId).map((n) => n.id),
    patch,
  };
}
