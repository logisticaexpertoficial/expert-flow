export type Recorte = { x: number; largura: number };

type Caixa = Recorte & { y: number; altura: number; tipo: string; id: string };

/** Agrupa cards inteiros em blocos que cabem mesmo na área útil de uma folha em retrato. */
export function blocosA4(formas: Caixa[], largura: number, altura: number) {
  if (largura <= 550 && altura <= 450) return [];
  const blocos: (Recorte & { y: number; altura: number; ids: string[] })[] = [];
  const margem = 16;
  for (const f of formas.filter(f => f.tipo !== "raia").sort((a, b) => a.x - b.x || a.y - b.y)) {
    const x = f.x - margem, y = f.y - margem;
    const direita = f.x + f.largura + margem, base = f.y + f.altura + margem;
    const bloco = blocos.find(b => direita - b.x <= 550 &&
      Math.max(b.y + b.altura, base) - Math.min(b.y, y) <= 450);
    if (!bloco) {
      blocos.push({ x, y, largura: direita - x, altura: base - y, ids: [f.id] });
    } else {
      bloco.largura = Math.max(bloco.largura, direita - bloco.x);
      bloco.altura = Math.max(bloco.y + bloco.altura, base) - Math.min(bloco.y, y);
      bloco.y = Math.min(bloco.y, y);
      bloco.ids.push(f.id);
    }
  }
  return blocos;
}
