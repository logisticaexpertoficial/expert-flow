// Bloco 2 — Conexões: destaque da linha selecionada / ligada ao card e nomes "De → Para" (só apresentação).
import { INFO_ELEMENTO, tipoDoNo } from "./elementos.ts";
import type { Aresta, Cenario } from "./tipos.ts";

export type DestaqueAresta = "selecionada" | "ligada" | null;

/** Qual destaque cada conexão recebe: a clicada, ou as que entram/saem do card selecionado. */
export function destaqueAresta(
  e: Pick<Aresta, "id" | "source" | "target">,
  arestaId: string | null,
  noId: string | null,
): DestaqueAresta {
  if (arestaId && e.id === arestaId) return "selecionada";
  if (noId && (e.source === noId || e.target === noId)) return "ligada";
  return null;
}

/** Nome legível de cada ponta da conexão (nome do card, ou o tipo do elemento quando não tem nome). */
export function nomesConexao(cenario: Cenario, e: Pick<Aresta, "source" | "target">): { de: string; para: string } {
  const nome = (id: string) => {
    const n = cenario.nodes.find((x) => x.id === id);
    if (!n) return "(removido)";
    return n.data.label?.trim() || INFO_ELEMENTO[tipoDoNo(n)].rotulo;
  };
  return { de: nome(e.source), para: nome(e.target) };
}
