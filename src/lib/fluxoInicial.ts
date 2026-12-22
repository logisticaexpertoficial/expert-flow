// UX-06 — Um fluxo criado pelo usuário já nasce com o esqueleto Início → Atividade 1 → Fim, ligado.
// Função pura: usa os mesmos valores padrão de "Atividade" da paleta (criarElemento) e não toca em fórmulas.
// Fluxos de importação, modelos e subprocessos continuam usando criarFluxo (vazio).
import { criarElemento, novaLigacao } from "./elementos.ts";
import { criarFluxo } from "./operacoes.ts";
import { tamanhoNovo } from "./posicaoNova.ts";
import type { Cenario, EtapaNode, Fluxo, TipoNo } from "./tipos.ts";

/** Espaço horizontal entre os três quadros (px do desenho): cabe a seta e deixa o desenho respirar. */
export const VAO_ESQUELETO = 72;
const ORIGEM = { x: 80, y: 120 };

export function criarFluxoComEsqueleto(nome: string): Fluxo {
  const fluxo = criarFluxo(nome);
  const tipos: TipoNo[] = ["inicio", "etapa", "fim"];
  const alturas = tipos.map((t) => tamanhoNovo(t).altura);
  const linha = Math.max(...alturas);
  let x = ORIGEM.x;
  const nodes: EtapaNode[] = [];
  tipos.forEach((tipo, i) => {
    const t = tamanhoNovo(tipo);
    // Centraliza na mesma linha para as setas saírem retas.
    nodes.push(criarElemento(tipo, { x, y: ORIGEM.y + (linha - alturas[i]) / 2 }, { nodes, edges: [] }));
    x += t.largura + VAO_ESQUELETO;
  });
  const edges: Cenario["edges"] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const e = novaLigacao({ nodes, edges }, { source: nodes[i].id, target: nodes[i + 1].id, sourceHandle: null, targetHandle: null });
    if (e) edges.push(e);
  }
  return { ...fluxo, atual: { nodes, edges } };
}
