import assert from "node:assert/strict";
import { test } from "node:test";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { layoutDesenho, limitesRotulo, tracadosSeCruzam } from "../src/lib/desenho.ts";
import { formatarBRL } from "../src/lib/formato.ts";
import { criarClienteDeModelo, MODELOS } from "../src/lib/modelos.ts";
import { caixaNoPonto, distanciaTrechos, posicoesDosRotulos, type Caixa, type Ponto } from "../src/lib/rotaAresta.ts";
import { versaoApp } from "../src/lib/versao.ts";
import { deslocamentoAoAmpliar, inicioNaTela } from "../src/lib/zoom.ts";

const trechos = (pontos: Ponto[]) => pontos.slice(1).map((b, i) => [pontos[i], b] as const);
const pontosDe = (d: string): Ponto[] => [...d.matchAll(/(?:M|L) (-?[\d.]+) (-?[\d.]+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));

/** Menor distância, em pt no recorte ampliado, entre conectores sem origem nem destino em comum. */
const PT_POR_UNIDADE_DETALHE = ((132 / 25.4) * 72) / 550;

test("desenho do PDF: conectores sem ponta em comum ficam a pelo menos 8 pt no detalhe, em todos os modelos", () => {
  const falhas: string[] = [];
  for (const m of MODELOS) {
    const cliente = criarClienteDeModelo(m.id);
    for (const fluxo of cliente.fluxos) {
      for (const [nome, cenario] of [["atual", fluxo.atual], ["proposto", fluxo.proposto]] as const) {
        if (!cenario) continue;
        const { ligacoes } = layoutDesenho(cenario, cliente.cargos);
        ligacoes.forEach((a, i) => ligacoes.slice(i + 1).forEach((b) => {
          if (a.origemId === b.origemId || a.destinoId === b.destinoId) return;
          const menor = Math.min(...trechos(pontosDe(a.d)).flatMap((x) => trechos(pontosDe(b.d)).map((y) => distanciaTrechos(x, y))));
          if (menor * PT_POR_UNIDADE_DETALHE < 8) falhas.push(`${m.id}/${nome}: ${a.id} × ${b.id} = ${menor.toFixed(1)}`);
        }));
      }
    }
  }
  assert.deepEqual(falhas, []);
});

/** Cruzamentos entre ligações sem ponta em comum no traçado original (antes de separar as coladas). */
const CRUZAMENTOS_ORIGINAIS: Record<string, number> = { "pcp/atual": 2, "pcp/proposto": 2 };

test("desenho do PDF: separar conectores não aumenta os cruzamentos, em todos os modelos", () => {
  let total = 0;
  for (const m of MODELOS) {
    const cliente = criarClienteDeModelo(m.id);
    for (const fluxo of cliente.fluxos) {
      for (const [nome, cenario] of [["atual", fluxo.atual], ["proposto", fluxo.proposto]] as const) {
        if (!cenario) continue;
        const { ligacoes } = layoutDesenho(cenario, cliente.cargos);
        const pares = ligacoes.flatMap((a, i) => ligacoes.slice(i + 1)
          .filter((b) => a.origemId !== b.origemId && a.destinoId !== b.destinoId && tracadosSeCruzam(pontosDe(a.d), pontosDe(b.d)))
          .map((b) => `${a.id} × ${b.id}`));
        assert.ok(pares.length <= (CRUZAMENTOS_ORIGINAIS[`${m.id}/${nome}`] ?? 0), `${m.id}/${nome}: ${pares.join(", ")}`);
        // Negociar antecipação → sequenciamento não passa por cima de Reprogramar → Liberar.
        assert.ok(!pares.includes("lig-p3-p4 × lig-p7-p5"), `${m.id}/${nome}`);
        total += pares.length;
      }
    }
  }
  assert.ok(total <= 4, `total ${total}`);
});

const toca = ([a, b]: readonly [Ponto, Ponto], c: Caixa) =>
  Math.max(a.x, b.x) > c.left && Math.min(a.x, b.x) < c.right && Math.max(a.y, b.y) > c.top && Math.min(a.y, b.y) < c.bottom;

test("rótulos SIM/NÃO: saem de baixo de outra linha, sem cair em card nem em outro rótulo", () => {
  const rotas = new Map<string, Ponto[]>([
    ["nao", [{ x: 0, y: 0 }, { x: 300, y: 0 }]],
    ["outra", [{ x: 150, y: -100 }, { x: 150, y: 100 }]],
    ["sim", [{ x: 0, y: 10 }, { x: 0, y: 200 }, { x: 300, y: 200 }]],
  ]);
  const cards: Caixa[] = [{ left: 180, top: -40, right: 260, bottom: 40 }];
  const itens = [{ id: "nao", largura: 40, altura: 24 }, { id: "sim", largura: 40, altura: 24 }];
  const posicoes = posicoesDosRotulos(itens, rotas, cards);
  const caixas = itens.map((i) => caixaNoPonto(posicoes.get(i.id)!, i.largura, i.altura));
  itens.forEach((item, i) => {
    const alheias = [...rotas].filter(([id]) => id !== item.id).flatMap(([, p]) => trechos(p));
    assert.ok(!alheias.some((t) => toca(t, caixas[i])), `${item.id} coberto`);
    assert.ok(!cards.some((c) => c.left < caixas[i].right && c.right > caixas[i].left && c.top < caixas[i].bottom && c.bottom > caixas[i].top));
  });
  assert.ok(caixas[0].right <= caixas[1].left || caixas[1].right <= caixas[0].left || caixas[0].bottom <= caixas[1].top || caixas[1].bottom <= caixas[0].top);
});

test("rótulo sem conflito fica onde sempre ficou (meio do trecho mais longo)", () => {
  const posicoes = posicoesDosRotulos([{ id: "a", largura: 40, altura: 24 }], new Map([["a", [{ x: 0, y: 0 }, { x: 200, y: 0 }]]]), []);
  assert.deepEqual(posicoes.get("a"), { x: 100, y: 0 });
});

test("rótulo apertado: passa por cima de linha, nunca de card ou nome de elemento", () => {
  // Toda posição sem o card cai sobre uma das duas linhas verticais; sobre o card não há linha nenhuma.
  const rotas = new Map<string, Ponto[]>([
    ["sim", [{ x: 0, y: 0 }, { x: 100, y: 0 }]],
    ["a", [{ x: 70, y: -100 }, { x: 70, y: 100 }]],
    ["b", [{ x: 100, y: -100 }, { x: 100, y: 100 }]],
  ]);
  const card: Caixa = { left: -100, top: -100, right: 40, bottom: 100 };
  const caixa = caixaNoPonto(posicoesDosRotulos([{ id: "sim", largura: 40, altura: 24 }], rotas, [card]).get("sim")!, 40, 24);
  assert.ok(caixa.left >= card.right, `rótulo sobre o card: ${JSON.stringify(caixa)}`);
});

test("desenho do PDF: rótulo de linha retraçada não cai sobre card (4 cards)", () => {
  const card = (id: string, x: number, y: number) => ({ id, type: "etapa" as const, position: { x, y },
    data: { label: id, tempoMinutos: 0, frequenciaMensal: 0, cargoId: null, custoHoraManual: null, sistemaIds: [], modo: "manual" as const },
  });
  const cenario = {
    nodes: [card("a", 0, 0), card("b", 320, 120), card("c", 60, 130), card("d", 380, 250)],
    edges: [
      { id: "ab", source: "a", target: "b", data: { rotulo: "SIM" } },
      { id: "cd", source: "c", target: "d", data: { rotulo: "NAO" } },
    ],
  };
  const { ligacoes, formas } = layoutDesenho(cenario);
  assert.equal(ligacoes.length, 2);
  for (const ligacao of ligacoes) {
    assert.ok(ligacao.rotulo.texto, `${ligacao.id} sem rótulo`);
    const r = limitesRotulo(ligacao);
    for (const f of formas) {
      const sobrepoe = r.x < f.x + f.largura && r.x + r.largura > f.x && r.y < f.y + f.altura && r.y + r.altura > f.y;
      assert.ok(!sobrepoe, `rótulo de ${ligacao.id} sobre o card ${f.id}`);
    }
  }
});

test("desenho do PDF com ~72 ligações (PCP 6×) é traçado rápido", () => {
  const cliente = criarClienteDeModelo("pcp");
  const { atual, proposto } = cliente.fluxos[0];
  for (const base of [atual, proposto!]) {
    const ys = base.nodes.map((n) => n.position.y);
    const passo = Math.max(...ys) - Math.min(...ys) + 400;
    const copias = [0, 1, 2, 3, 4, 5];
    const cenario = {
      nodes: copias.flatMap((i) => base.nodes.map((n) => ({ ...n, id: `${i}-${n.id}`, position: { x: n.position.x, y: n.position.y + i * passo } }))),
      edges: copias.flatMap((i) => base.edges.map((e) => ({ ...e, id: `${i}-${e.id}`, source: `${i}-${e.source}`, target: `${i}-${e.target}` }))),
    };
    const inicio = performance.now();
    const { ligacoes } = layoutDesenho(cenario, cliente.cargos);
    const tempo = performance.now() - inicio;
    assert.ok(ligacoes.length >= 72, `${ligacoes.length} ligações`);
    // Folga para máquina de integração lenta; antes da correção passava de 6 s.
    assert.ok(tempo < 1500, `${tempo.toFixed(0)} ms`);
  }
});

test("celular: ampliar mantém o ponto de leitura parado", () => {
  // Início 150 px à esquerda do centro; de 100% para 200% ele continua no mesmo lugar da tela.
  const ancora = { x: -150, y: 20 };
  const antes = { x: 30, y: 0 };
  const depois = deslocamentoAoAmpliar(antes, ancora, 2);
  // Ponto do desenho sob a âncora antes e sua posição na tela depois.
  assert.equal(((ancora.x - antes.x) / 1) * 2 + depois.x, ancora.x);
  assert.equal(((ancora.y - antes.y) / 1) * 2 + depois.y, ancora.y);
});

test("celular: o começo só conta como visível quando está inteiro no visor", () => {
  const visor = { left: 0, top: 0, right: 390, bottom: 300 };
  assert.ok(inicioNaTela(visor, { left: 10, top: 100, right: 50, bottom: 140 }));
  assert.ok(!inicioNaTela(visor, { left: -20, top: 100, right: 20, bottom: 140 }));
  assert.ok(!inicioNaTela(visor, { left: 10, top: 320, right: 50, bottom: 360 }));
});

test("comparativo: o maior valor testado tem prefixo separável por R$", () => {
  assert.equal(formatarBRL(9_999_999.99), "R$\u00a09.999.999,99");
});

test("versão 0.12.2 e custos de referência da Expedição intactos", () => {
  assert.equal(versaoApp, "0.12.2");
  const cliente = criarClienteDeModelo("expedicao");
  const { atual, proposto } = cliente.fluxos[0];
  const c = compararCenarios(atual, proposto!, cliente);
  assert.equal(c.atual.totalMensal.toFixed(2), "33197.40");
  assert.equal(c.proposto.totalMensal.toFixed(2), "30507.42");
  assert.equal(c.resultadoLiquidoMensal.toFixed(2), "2689.98");
});
