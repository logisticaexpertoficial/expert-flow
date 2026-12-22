import { tamanhoNo, tipoDoNo } from "./elementos.ts";
import type { Cenario } from "./tipos.ts";

/** Centro da atividade dentro da faixa; em sobreposição vence a menor raia. */
export function atribuirRaias(cenario: Cenario): Cenario {
  const raias = cenario.nodes.filter((n) => tipoDoNo(n) === "raia");
  return {
    ...cenario,
    nodes: cenario.nodes.map((n) => {
      if (tipoDoNo(n) !== "etapa") return n;
      const t = tamanhoNo(n),
        x = n.position.x + t.largura / 2,
        y = n.position.y + t.altura / 2;
      const raia = raias
        .filter((r) => {
          const z = tamanhoNo(r);
          return (
            x >= r.position.x &&
            x <= r.position.x + z.largura &&
            y >= r.position.y &&
            y <= r.position.y + z.altura
          );
        })
        .sort(
          (a, b) =>
            tamanhoNo(a).largura * tamanhoNo(a).altura -
            tamanhoNo(b).largura * tamanhoNo(b).altura,
        )[0];
      const cargo =
        raia?.data.raiaTipo === "cargo" ? (raia.data.raiaRefId ?? null) : null;
      const sistema =
        raia?.data.raiaTipo === "sistema"
          ? (raia.data.raiaRefId ?? null)
          : null;
      let data = n.data;
      // Metadados permitem remover somente o vínculo atribuído pela raia, até se ela foi excluída.
      if (
        n.raiaCargoId &&
        n.raiaCargoId !== cargo &&
        data.cargoId === n.raiaCargoId
      )
        data = { ...data, cargoId: null };
      if (n.raiaSistemaId && n.raiaSistemaId !== sistema)
        data = {
          ...data,
          sistemaIds: data.sistemaIds.filter((id) => id !== n.raiaSistemaId),
        };
      // Recalcular dimensões ou editar uma atividade não desfaz a sobrescrita manual do custo/hora.
      if (cargo && (n.raiaId !== raia?.id || n.raiaCargoId !== cargo))
        data = { ...data, cargoId: cargo, custoHoraManual: null };
      if (sistema && (n.raiaId !== raia?.id || n.raiaSistemaId !== sistema))
        data = {
          ...data,
          sistemaIds: [...new Set([...data.sistemaIds, sistema])],
        };
      return {
        ...n,
        raiaId: raia?.id ?? null,
        raiaCargoId: cargo,
        raiaSistemaId: sistema,
        data,
      };
    }),
  };
}

/** Mudança mínima de nó (estrutura do NodeChange do React Flow, sem depender dele aqui). */
export type MudancaNo = { id?: string; type: string; dragging?: boolean; resizing?: boolean; item?: unknown };

/**
 * Separa arrasto de redimensionamento.
 * - Arrasto (mouse ou teclado) emite `position` COM a chave `dragging` → a raia leva o conteúdo.
 * - O NodeResizer, ao puxar a borda esquerda/de cima, emite `position` SEM `dragging`
 *   junto de `dimensions` → só a moldura muda; os quadros ficam onde estão.
 * `proprios`: nós que já recebem deslocamento do próprio React Flow (seleção múltipla),
 * para não deslocar duas vezes quem foi arrastado junto com a raia.
 */
export function classificarMudancas(changes: MudancaNo[]): { arrastadas: Set<string>; proprios: Set<string> } {
  const redimensionadas = new Set(changes.filter((c) => c.type === "dimensions" && c.resizing !== undefined).map((c) => String(c.id)));
  const arrastadas = new Set<string>();
  const proprios = new Set<string>();
  for (const c of changes) {
    if (!c.id || c.type !== "position" || !("dragging" in c) || c.dragging === undefined) continue;
    proprios.add(c.id);
    if (!redimensionadas.has(c.id)) arrastadas.add(c.id);
  }
  return { arrastadas, proprios };
}

/**
 * Posições absolutas evitam saltos ao trocar de raia; ARRASTAR uma raia leva seu conteúdo.
 * Redimensionar não leva: passe `arrastadas` (de classificarMudancas) para limitar quem desloca.
 * Sem `arrastadas` (compatibilidade): toda raia que mudou de posição leva o conteúdo.
 */
export function moverConteudo(
  antes: Cenario,
  depois: Cenario,
  opcoes?: { arrastadas?: Set<string>; proprios?: Set<string> },
): Cenario {
  const deslocamentos = new Map(
    depois.nodes
      .filter((n) => tipoDoNo(n) === "raia" && (!opcoes?.arrastadas || opcoes.arrastadas.has(n.id)))
      .map((n) => {
        const a = antes.nodes.find((a) => a.id === n.id);
        return [
          n.id,
          {
            x: n.position.x - (a?.position.x ?? n.position.x),
            y: n.position.y - (a?.position.y ?? n.position.y),
          },
        ];
      }),
  );
  return atribuirRaias({
    ...depois,
    nodes: depois.nodes.map((n) => {
      if (opcoes?.proprios?.has(n.id)) return n;
      const d = deslocamentos.get(String(n.raiaId));
      return d && (d.x || d.y)
        ? { ...n, position: { x: n.position.x + d.x, y: n.position.y + d.y } }
        : n;
    }),
  });
}

/** Menor raia possível (desenho e redimensionamento). */
export const RAIA_MINIMA = { largura: 200, altura: 80 } as const;

type Ponto = { x: number; y: number };

/** Retângulo desenhado com o mouse (dois cantos quaisquer, em coordenadas do desenho), com tamanho mínimo. */
export function retanguloRaia(a: Ponto, b: Ponto): { x: number; y: number; largura: number; altura: number } {
  return {
    x: Math.round(Math.min(a.x, b.x)),
    y: Math.round(Math.min(a.y, b.y)),
    largura: Math.round(Math.max(RAIA_MINIMA.largura, Math.abs(b.x - a.x))),
    altura: Math.round(Math.max(RAIA_MINIMA.altura, Math.abs(b.y - a.y))),
  };
}

/**
 * Raia desenhada: entra no fundo com a posição/tamanho do retângulo e fica selecionada.
 * NENHUM outro nó muda de posição; quem tem o centro dentro passa a pertencer à raia (atribuirRaias).
 */
export function adicionarRaiaDesenhada(
  cenario: Cenario,
  raia: Cenario["nodes"][number],
  ret: { x: number; y: number; largura: number; altura: number },
): Cenario {
  const nova = { ...raia, position: { x: ret.x, y: ret.y }, style: { ...((raia.style as object | undefined) ?? {}), width: ret.largura, height: ret.altura }, zIndex: -1, selected: true };
  return atribuirRaias({
    ...cenario,
    nodes: [nova, ...cenario.nodes.map((n) => (n.selected ? { ...n, selected: false } : n))],
  });
}

/** Raia rápida (retângulo pronto): logo abaixo de tudo o que já existe, para não cair por cima dos quadros. */
export function posicaoRaiaRapida(cenario: Cenario): Ponto {
  if (!cenario.nodes.length) return { x: 40, y: 80 };
  let minX = Infinity, maxY = -Infinity;
  for (const n of cenario.nodes) {
    minX = Math.min(minX, n.position.x);
    maxY = Math.max(maxY, n.position.y + tamanhoNo(n).altura);
  }
  return { x: Math.round(minX), y: Math.round(maxY + 40) };
}
