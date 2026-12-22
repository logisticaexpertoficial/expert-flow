// Quanto deslocar a visão (px na tela) para um retângulo ficar dentro de uma área, com folga.
// Só o necessário: se já está visível, devolve zero (a visão não "foge").

export type Retangulo = { left: number; top: number; right: number; bottom: number };

function eixo(ini: number, fim: number, areaIni: number, areaFim: number, margem: number): number {
  const minimo = areaIni + margem;
  const maximo = areaFim - margem;
  // Maior que a área: alinha o início (título do card) à borda.
  if (fim - ini > maximo - minimo) return minimo - ini;
  if (fim > maximo) return maximo - fim;
  if (ini < minimo) return minimo - ini;
  return 0;
}

export function deslocamentoParaVisivel(alvo: Retangulo, area: Retangulo, margem = 24): { x: number; y: number } {
  return {
    x: eixo(alvo.left, alvo.right, area.left, area.right, margem),
    y: eixo(alvo.top, alvo.bottom, area.top, area.bottom, margem),
  };
}

/**
 * v0.7.0 — Celular: a folha inferior (painel da atividade) fica por cima do desenho. A área útil
 * termina no topo da folha, para o card selecionado não ficar escondido embaixo dela.
 */
export function areaAcimaDaFolha(area: Retangulo, folha: Retangulo | null | undefined): Retangulo {
  if (!folha || folha.top <= area.top || folha.top >= area.bottom) return area;
  return { left: area.left, top: area.top, right: area.right, bottom: folha.top };
}

type Ponto = { x: number; y: number };

// Nós virtualizados podem estar fora do DOM e ainda sem medidas.
export function projetarNo(
  no: { position: Ponto; positionAbsolute?: Ponto; width?: number | null; height?: number | null },
  tamanho: { largura: number; altura: number },
  vista: Ponto & { zoom: number },
  desenho: Retangulo,
): Retangulo {
  const posicao = no.positionAbsolute ?? no.position;
  const left = desenho.left + vista.x + posicao.x * vista.zoom;
  const top = desenho.top + vista.y + posicao.y * vista.zoom;
  return {
    left, top,
    right: left + (no.width ?? tamanho.largura) * vista.zoom,
    bottom: top + (no.height ?? tamanho.altura) * vista.zoom,
  };
}
