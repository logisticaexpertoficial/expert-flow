// Mitigação do duplo clique (F2/F3-D): o 1º clique numa atividade abre o painel lateral e o canvas
// encolhe; o 2º clique pode cair no painel recém-aberto. Se chegar dentro do limite, vale como
// duplo clique no card (renomeia a atividade). Função pura para ser testada sem navegador.

export const LIMITE_DUPLO_CLIQUE_MS = 450;

export type UltimoClique = { id: string; t: number } | null;

/** Id da atividade que deve ser editada no card, ou null (clique normal no painel). */
export function duploCliqueNoPainel(ultimo: UltimoClique, agora: number, limite = LIMITE_DUPLO_CLIQUE_MS): string | null {
  if (!ultimo) return null;
  const dt = agora - ultimo.t;
  return dt >= 0 && dt < limite ? ultimo.id : null;
}

/**
 * v0.7.0 — No toque (celular/tablet), um duplo toque rápido costuma ser só "selecionar com pressa":
 * não abre a edição do nome. O nome também pode ser alterado na folha da atividade.
 * Mouse e caneta mantêm o duplo clique.
 */
export function duploCliqueAbreEdicao(tipoPonteiro: string | null | undefined): boolean {
  return tipoPonteiro !== "touch";
}
