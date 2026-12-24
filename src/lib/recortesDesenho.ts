import { limitesRotulo, type Ligacao, type Limites } from "./desenho.ts";

export type Recorte = { x: number; largura: number };

type Caixa = Recorte & { y: number; altura: number; legenda?: Limites; tipo: string; id: string };

/** Agrupa cards inteiros em blocos que cabem mesmo na área útil de uma folha em retrato. */
export function blocosA4(formas: Caixa[], largura: number, altura: number, ligacoes: readonly Ligacao[] = []) {
  if (largura <= 550 && altura <= 450) return [];
  const blocos: (Recorte & { y: number; altura: number; ids: string[]; idsRotulos: string[] })[] = [];
  const margem = 16;
  const unir = (a: Limites, b: Limites): Limites => {
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    return {
      x, y,
      largura: Math.max(a.x + a.largura, b.x + b.largura) - x,
      altura: Math.max(a.y + a.altura, b.y + b.altura) - y,
    };
  };
  const comMargem = (c: Limites): Limites =>
    ({ x: c.x - margem, y: c.y - margem, largura: c.largura + 2 * margem, altura: c.altura + 2 * margem });
  const textos = ligacoes.filter(l => l.rotulo.texto && !l.rotulo.soIcone);
  for (const f of formas.filter(f => f.tipo !== "raia").sort((a, b) => a.x - b.x || a.y - b.y)) {
    // O card ocupa o bloco junto com a própria legenda e os rótulos de texto que saem dele.
    const proprios = textos.filter(l => l.origemId === f.id);
    const caixa = comMargem([...(f.legenda ? [f.legenda] : []), ...proprios.map(limitesRotulo)]
      .reduce<Limites>(unir, { x: f.x, y: f.y, largura: f.largura, altura: f.altura }));
    const bloco = blocos.find(b => {
      const junto = unir(b, caixa);
      return junto.largura <= 550 && junto.altura <= 450;
    });
    const idsRotulos = proprios.map(l => l.id);
    if (!bloco) blocos.push({ ...caixa, ids: [f.id], idsRotulos });
    else {
      Object.assign(bloco, unir(bloco, caixa));
      bloco.ids.push(f.id);
      bloco.idsRotulos.push(...idsRotulos);
    }
  }
  // O ícone de passagem fica no meio do traçado: vai para o bloco que contém esse ponto (ou o da origem).
  const icones = ligacoes.filter(l => l.rotulo.texto && l.rotulo.soIcone).flatMap(l => {
    const contem = (b: Limites) => l.rx >= b.x && l.rx <= b.x + b.largura && l.ry >= b.y && l.ry <= b.y + b.altura;
    const origem = blocos.find(b => b.ids.includes(l.origemId));
    const dono = origem && contem(origem) ? origem : blocos.find(contem) ?? origem;
    return dono ? [{ l, dono }] : [];
  });
  // Ampliar só depois de escolher todos os donos, para uma ampliação não mudar a escolha seguinte.
  for (const { l, dono } of icones) {
    Object.assign(dono, unir(dono, comMargem(limitesRotulo(l))));
    dono.idsRotulos.push(l.id);
  }
  return blocos;
}
