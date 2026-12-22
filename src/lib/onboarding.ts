import type { Cliente } from "./tipos.ts";

export const CHAVE_ONBOARDING = "opsbp:onboarding:v1";
export type RegistroOnboarding = "dispensado" | "concluido" | null;

/** O cliente tem algum fluxo com o Atual ou o Proposto desenhado. */
export function clienteTemFluxoDesenhado(cliente: Pick<Cliente, "fluxos"> | null) {
  return Boolean(cliente?.fluxos.some((f) => f.atual.nodes.length > 0 || (f.proposto?.nodes.length ?? 0) > 0));
}

/**
 * A preferência é do navegador; o progresso sempre pertence ao cliente ativo.
 * Com um fluxo desenhado o banner some, mesmo faltando cargos ou sistemas: o aviso de aba
 * pendente da Sidebar cobre o que resta.
 */
export function estadoOnboarding(
  cliente: Pick<Cliente, "cargos" | "sistemas" | "fluxos"> | null,
  registro: RegistroOnboarding,
) {
  const passos = [
    Boolean(cliente?.cargos.length),
    Boolean(cliente?.sistemas.length),
    clienteTemFluxoDesenhado(cliente),
  ];
  const concluidos = passos.filter(Boolean).length;
  const completo = concluidos === 3;
  // UX-nota: A (esconder com fluxo desenhado) em vez de B (botão "?"): zero botão novo.
  return { passos, concluidos, completo, visivel: Boolean(cliente) && registro === null && !completo && !passos[2] };
}
