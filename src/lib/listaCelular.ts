import type { Cenario } from "./tipos.ts";

/**
 * Atividades que só acontecem por um ramo de decisão ("Se SIM · Falta ou avaria de volume?").
 * A condição segue pelo ramo e some onde os caminhos se juntam: dali em diante a atividade é sempre feita.
 * Também não há condição se a atividade é feita mesmo sem o ramo, contando os retornos.
 */
export function condicoesDoFluxo(cenario: Cenario): Map<string, string> {
  const nos = new Map(cenario.nodes.map((n) => [n.id, n]));
  const ordem = ordemDoFluxo(cenario);
  // De cada atividade condicional: o texto e a saída da decisão que abriu o ramo.
  const ramos = new Map<string, { texto: string; saida: Cenario["edges"][number] }>();
  for (const id of [...ordem.keys()]) {
    const entradas = cenario.edges.filter((e) => e.target === id && e.data?.tipo !== "retorno" && nos.has(e.source));
    const vindas = entradas.map((e) => {
      const origem = nos.get(e.source)!;
      if (origem.type !== "decisao") return ramos.get(e.source);
      const ramo = e.data?.rotulo?.trim();
      return { texto: (ramo ? `Se ${ramo.toLocaleUpperCase("pt-BR")}` : "Depende de") + " · " + origem.data.label, saida: e };
    });
    const vinda = vindas[0];
    if (vinda && vindas.every((v) => v?.texto === vinda.texto) && !feitaSemORamo(cenario,vinda.saida, id)) ramos.set(id, vinda);
  }
  return new Map([...ramos].map(([id, r]) => [id, r.texto]));
}

/**
 * A atividade acontece mesmo sem o ramo: outra saída da decisão chega nela sem repetir a pergunta,
 * ou nenhum caminho até um fim do fluxo a evita (ex.: o outro ramo volta por um retorno e passa por ela).
 */
function feitaSemORamo({ edges }: Cenario, saida: Cenario["edges"][number], alvo: string) {
  const depois = (id: string) => edges.filter((e) => e.source === id).map((e) => e.target);
  const alcance = (inicio: string[], barreira: string) => {
    const vistos = new Set(inicio.filter((id) => id !== barreira));
    for (const id of vistos) for (const proximo of depois(id)) if (proximo !== barreira) vistos.add(proximo);
    return [...vistos];
  };
  const outras = edges.filter((e) => e.source === saida.source && e.id !== saida.id).map((e) => e.target);
  return alcance(outras, saida.source).includes(alvo) || alcance([saida.source], alvo).every((id) => depois(id).length > 0);
}

/** Respeita as ligações. Posição desempata ramos paralelos e trechos sem conexão. */
export function ordemDoFluxo({ nodes, edges }: Cenario) {
  const pendentes = new Set([...nodes].sort((a, b) =>
    a.position.x - b.position.x || a.position.y - b.position.y).map(n => n.id));
  const entradas = new Map([...pendentes].map(id => [id, 0]));
  const saidas = new Map<string, string[]>();
  for (const { source, target, data } of edges) {
    if (data?.tipo === "retorno" || !pendentes.has(source) || !pendentes.has(target)) continue;
    entradas.set(target, entradas.get(target)! + 1);
    const destinos = saidas.get(source) ?? [];
    destinos.push(target);
    saidas.set(source, destinos);
  }
  const ordem = new Map<string, number>();
  while (pendentes.size) {
    // Em ciclos sem retorno marcado, retoma pelo primeiro nó ainda não visitado.
    const id = [...pendentes].find(i => !entradas.get(i)) ?? pendentes.values().next().value!;
    pendentes.delete(id);
    ordem.set(id, ordem.size);
    for (const destino of saidas.get(id) ?? []) entradas.set(destino, entradas.get(destino)! - 1);
  }
  return ordem;
}
