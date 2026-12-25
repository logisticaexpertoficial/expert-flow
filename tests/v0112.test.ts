import assert from "node:assert/strict";
import { test } from "node:test";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { HANDLE_DECISAO_NAO, HANDLE_ENTRADA_TOPO, HANDLE_SAIDA_BAIXO, tipoDoNo } from "../src/lib/elementos.ts";
import { INFO_MODO } from "../src/lib/modos.ts";
import { criarClienteDeModelo, MODELOS } from "../src/lib/modelos.ts";
import { limparPontos, obstaculosProximos, rotaOrtogonal, type Caixa, type Lado, type Ponto } from "../src/lib/rotaAresta.ts";
import { INFO_TIPO_ATIVIDADE } from "../src/lib/tipoAtividade.ts";
import type { Cenario } from "../src/lib/tipos.ts";

/** Caixas como o canvas as mede: a atividade cresce com o conteúdo, por isso a altura varia no teste. */
function caixas(cenario: Cenario, alturaEtapa: number) {
  return new Map(cenario.nodes.filter((n) => tipoDoNo(n) !== "raia").map((n) => {
    const tipo = tipoDoNo(n);
    const [w, h] = tipo === "etapa" ? [208, alturaEtapa] : tipo === "subprocesso" ? [208, 100] : tipo === "decisao" ? [104, 104] : [56, 56];
    return [n.id, { left: n.position.x, top: n.position.y, right: n.position.x + w, bottom: n.position.y + h } as Caixa];
  }));
}

/** Ponto de conexão como o React Flow mede: nas laterais e no losango, 8 px fora; por cima e por baixo, 17 px. */
function alca(c: Caixa, lado: Lado, decisao: boolean): Ponto {
  const x = (c.left + c.right) / 2, y = (c.top + c.bottom) / 2;
  if (lado === "left") return { x: c.left - 8, y };
  if (lado === "right") return { x: c.right + 8, y };
  const fora = decisao ? 8 : 17;
  return { x, y: lado === "top" ? c.top - fora : c.bottom + fora };
}

/** Verdadeiro se o trecho ortogonal passa por dentro do card (encostar na borda não conta). */
const penetra = (a: Ponto, b: Ponto, c: Caixa) =>
  Math.max(a.x, b.x) > c.left && Math.min(a.x, b.x) < c.right && Math.max(a.y, b.y) > c.top && Math.min(a.y, b.y) < c.bottom;

test("nos modelos prontos, Atual e Proposto, nenhuma ligação atravessa card (nem origem nem destino)", () => {
  const falhas: string[] = [];
  let ligacoes = 0;
  for (const modelo of MODELOS) {
    for (const fluxo of criarClienteDeModelo(modelo.id).fluxos) {
      for (const [nome, cenario] of [["atual", fluxo.atual], ["proposto", fluxo.proposto]] as const) {
        if (!cenario) continue;
        for (const altura of [84, 120, 150]) {
          const cards = caixas(cenario, altura);
          for (const e of cenario.edges) {
            const a = cards.get(e.source)!, b = cards.get(e.target)!;
            const decisao = tipoDoNo(cenario.nodes.find((n) => n.id === e.source)!) === "decisao";
            const ladoA: Lado = e.sourceHandle === HANDLE_SAIDA_BAIXO || (decisao && e.sourceHandle === HANDLE_DECISAO_NAO) ? "bottom" : "right";
            const ladoB: Lado = e.targetHandle === HANDLE_ENTRADA_TOPO ? "top" : "left";
            const destinoDecisao = tipoDoNo(cenario.nodes.find((n) => n.id === e.target)!) === "decisao";
            const origem = alca(a, ladoA, decisao), destino = alca(b, ladoB, destinoDecisao);
            const outros = obstaculosProximos([...cards].filter(([id]) => id !== e.source && id !== e.target).map(([, c]) => c), origem, destino);
            const pontos = rotaOrtogonal(origem, ladoA, destino, ladoB, outros, a, b);
            ligacoes++;
            for (let i = 1; i < pontos.length; i++) {
              for (const [id, c] of cards) {
                if (penetra(pontos[i - 1], pontos[i], c)) falhas.push(`${modelo.id}/${fluxo.nome}/${nome}/h${altura}: ${e.source}→${e.target} atravessa ${id}`);
              }
            }
          }
        }
      }
    }
  }
  assert.ok(ligacoes > 0);
  assert.deepEqual(falhas, []);
});

test("limparPontos preserva o ponto em que a linha inverte o sentido", () => {
  const volta = [{ x: 100, y: 0 }, { x: 0, y: 0 }, { x: 40, y: 0 }];
  assert.deepEqual(limparPontos(volta), volta);
  const vertical = [{ x: 0, y: 0 }, { x: 0, y: 80 }, { x: 0, y: 30 }];
  assert.deepEqual(limparPontos(vertical), vertical);
  assert.deepEqual(limparPontos([{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 100, y: 0 }]), [{ x: 0, y: 0 }, { x: 100, y: 0 }]);
});

test("nenhum rótulo de modo repete um rótulo de tipo com outro sentido", () => {
  const excecoes = new Set(["Manual", "Automática"]);
  const tipos = new Set(Object.values(INFO_TIPO_ATIVIDADE).map((t) => t.rotulo));
  assert.deepEqual(Object.values(INFO_MODO).map((m) => m.rotulo).filter((r) => tipos.has(r) && !excecoes.has(r)), []);
});

test("valores em R$ do modelo Expedição não mudam", () => {
  const cliente = criarClienteDeModelo("expedicao");
  const { atual, proposto } = cliente.fluxos[0];
  const c = compararCenarios(atual, proposto!, cliente);
  assert.equal(c.atual.totalMensal.toFixed(2), "33197.40");
  assert.equal(c.proposto.totalMensal.toFixed(2), "30507.42");
  assert.equal(c.resultadoLiquidoMensal.toFixed(2), "2689.98");
});
