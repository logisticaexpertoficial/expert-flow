// UX-05 — Lembrar onde o usuário parou (cliente, fluxo, cenário e visão) ao recarregar.
// Guardado à parte, em localStorage (chave própria): NÃO entra nos dados do cliente, não altera o que é
// salvo/exportado e não dispara aviso de backup. Se algo sumiu (cliente/fluxo excluído), cai no padrão.
import type { Cliente, NomeCenario } from "./tipos.ts";

export const CHAVE_SESSAO = "opsbp:sessao:v1";

export type Sessao = {
  clienteId: string | null;
  fluxoId: string | null;
  cenario: NomeCenario;
  visao: "desenho" | "comparativo" | "tabela";
};

type Armazem = Pick<Storage, "getItem" | "setItem">;
export function armazemLocal(): Armazem | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

const VISOES = ["desenho", "comparativo", "tabela"] as const;

export function lerSessao(armazem: Armazem | null): Sessao | null {
  if (!armazem) return null;
  try {
    const bruto = armazem.getItem(CHAVE_SESSAO);
    if (!bruto) return null;
    const v = JSON.parse(bruto) as Partial<Sessao>;
    const texto = (x: unknown) => (typeof x === "string" ? x : null);
    return {
      clienteId: texto(v.clienteId),
      fluxoId: texto(v.fluxoId),
      cenario: v.cenario === "proposto" ? "proposto" : "atual",
      visao: VISOES.find((x) => x === v.visao) ?? "desenho",
    };
  } catch {
    return null;
  }
}

export function gravarSessao(armazem: Armazem | null, s: Sessao): void {
  try {
    armazem?.setItem(CHAVE_SESSAO, JSON.stringify(s));
  } catch {
    /* cota cheia ou modo privado: lembrar é só conveniência */
  }
}

/** Valida a sessão guardada contra os dados atuais. Sem sessão válida: primeiro cliente e primeiro fluxo (como antes). */
export function resolverSessao(clientes: readonly Cliente[], guardada: Sessao | null): Sessao {
  const padrao = clientes[0] ?? null;
  const cliente = clientes.find((c) => c.id === guardada?.clienteId) ?? padrao;
  const usouGuardada = !!cliente && cliente.id === guardada?.clienteId;
  // Fluxo guardado: vale mesmo "nenhum" (null = Visão do cliente) se o cliente é o guardado.
  let fluxo = cliente?.fluxos.find((f) => f.id === guardada?.fluxoId) ?? null;
  if (!fluxo && !(usouGuardada && guardada?.fluxoId === null && cliente!.fluxos.length > 0)) fluxo = cliente?.fluxos[0] ?? null;
  const cenario: NomeCenario = usouGuardada && guardada?.cenario === "proposto" && fluxo?.proposto ? "proposto" : "atual";
  const visao = !fluxo ? "desenho" : guardada?.visao === "comparativo" && !fluxo.proposto ? "desenho" : usouGuardada ? guardada!.visao : "desenho";
  return { clienteId: cliente?.id ?? null, fluxoId: fluxo?.id ?? null, cenario, visao };
}

type VisaoFluxo = Pick<Sessao, "cenario" | "visao">;
type AlvoFluxo = { clienteId: string; fluxoId: string; temProposto: boolean };

function chaveVisao({ clienteId, fluxoId }: AlvoFluxo): string {
  return `opsbp:visao-fluxo:v1:${JSON.stringify([clienteId, fluxoId])}`;
}

export function lerVisaoFluxo(armazem: Armazem | null, alvo: AlvoFluxo | null): VisaoFluxo {
  const padrao: VisaoFluxo = { cenario: "atual", visao: "desenho" };
  if (!alvo) return padrao;
  try {
    const bruto = armazem?.getItem(chaveVisao(alvo));
    if (!bruto) return padrao;
    const v = JSON.parse(bruto) as Partial<VisaoFluxo>;
    return {
      cenario: alvo.temProposto && v.cenario === "proposto" ? "proposto" : "atual",
      visao: v.visao === "tabela" || (alvo.temProposto && v.visao === "comparativo") ? v.visao : "desenho",
    };
  } catch {
    return padrao;
  }
}

export function gravarVisaoFluxo(armazem: Armazem | null, alvo: AlvoFluxo, { cenario, visao }: VisaoFluxo): void {
  try {
    armazem?.setItem(chaveVisao(alvo), JSON.stringify({ cenario, visao }));
  } catch {
    /* A visão atual continua disponível com o armazenamento bloqueado. */
  }
}
