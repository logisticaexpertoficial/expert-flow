import assert from "node:assert/strict";
import { test } from "node:test";
import { pessoasEmTempoIntegral } from "../src/lib/apresentacaoEconomia.ts";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { layoutDesenho, linhasCargo, tracadosSeCruzam } from "../src/lib/desenho.ts";
import { condicoesDoFluxo } from "../src/lib/listaCelular.ts";
import { areasSemCantos, cobreElemento, enquadramentoInicio, enquadramentoLivre } from "../src/lib/lod.ts";
import { HANDLE_DECISAO_NAO,HANDLE_ENTRADA_TOPO, HANDLE_SAIDA_BAIXO, tipoDoNo } from "../src/lib/elementos.ts";
import { criarClienteModeloArmazemReferencia } from "../src/lib/modeloArmazemReferencia.ts";
import { criarClienteDeModelo, MODELOS } from "../src/lib/modelos.ts";
import { colisoes, rotasDoFluxo, type Caixa, type Lado, type PedidoRota, type Ponto } from "../src/lib/rotaAresta.ts";
import type { Cenario } from "../src/lib/tipos.ts";

/** Todos os cenários (Atual e Proposto) de todos os modelos prontos. */
const cenariosProntos = () => MODELOS.flatMap((m) => criarClienteDeModelo(m.id).fluxos.flatMap((f) =>
  [["atual", f.atual], ["proposto", f.proposto]].flatMap(([nome, c]) =>
    c ? [{ onde: `${m.id}/${f.nome}/${nome}`, cenario: c as Cenario }] : [])));

/** Caixas e pontas como o canvas as mede (alças 8 px fora; por cima e por baixo, 17 px, ou 8 no losango). */
function medir(cenario: Cenario, alturaEtapa: number) {
  const tipo = new Map(cenario.nodes.map((n) => [n.id, tipoDoNo(n)]));
  const cards = new Map(cenario.nodes.filter((n) => tipoDoNo(n) !== "raia").map((n) => {
    const t = tipoDoNo(n);
    const [w, h] = t === "etapa" ? [208, alturaEtapa] : t === "subprocesso" ? [208, 100] : t === "decisao" ? [104, 104] : [56, 56];
    return [n.id, { left: n.position.x, top: n.position.y, right: n.position.x + w, bottom: n.position.y + h } as Caixa];
  }));
  const alca = (id: string, lado: Lado): Ponto => {
    const c = cards.get(id)!;
    const x = (c.left + c.right) / 2, y = (c.top + c.bottom) / 2;
    if (lado === "left") return { x: c.left - 8, y };
    if (lado === "right") return { x: c.right + 8, y };
    const fora = tipo.get(id) === "decisao" ? 8 : 17;
    return { x, y: lado === "top" ? c.top - fora : c.bottom + fora };
  };
  const pedidos: PedidoRota[] = cenario.edges.map((e) => {
    const ladoOrigem: Lado = e.sourceHandle === HANDLE_SAIDA_BAIXO || e.sourceHandle === HANDLE_DECISAO_NAO ? "bottom" : "right";
    const ladoDestino: Lado = e.targetHandle === HANDLE_ENTRADA_TOPO ? "top" : "left";
    return { id: e.id, source: e.source, target: e.target, retorno: e.data?.tipo === "retorno", origem: alca(e.source, ladoOrigem), ladoOrigem, destino: alca(e.target, ladoDestino), ladoDestino };
  });
  return { cards, pedidos };
}

/** Pares de trechos paralelos, sobrepostos e a menos de 8 px, entre ligações sem origem nem destino em comum. */
function colados(pedidos: PedidoRota[], rotas: Map<string, Ponto[]>) {
  const ruins: string[] = [];
  const trechos = pedidos.flatMap((p) => rotas.get(p.id)!.slice(1).map((b, i) => ({ p, a: rotas.get(p.id)![i], b })));
  for (const [i, m] of trechos.entries()) {
    for (const n of trechos.slice(i + 1)) {
      if (m.p.source === n.p.source || m.p.target === n.p.target) continue;
      const deitado = m.a.y === m.b.y;
      if (deitado !== (n.a.y === n.b.y)) continue;
      const eixo = deitado ? "x" : "y", faixa = deitado ? "y" : "x";
      const comum = Math.min(Math.max(m.a[eixo], m.b[eixo]), Math.max(n.a[eixo], n.b[eixo])) - Math.max(Math.min(m.a[eixo], m.b[eixo]), Math.min(n.a[eixo], n.b[eixo]));
      const distancia = Math.abs(m.a[faixa] - n.a[faixa]);
      if (comum > 0 && distancia < 8) ruins.push(`${m.p.id} × ${n.p.id} (${distancia} px)`);
    }
  }
  return ruins;
}

test("ligações sem origem nem destino em comum ficam a 8 px ou mais, sem atravessar cards", () => {
  const falhas: string[] = [];
  let ligacoes = 0;
  for (const { onde, cenario } of cenariosProntos()) {
    for (const altura of [84, 120, 150]) {
      const { cards, pedidos } = medir(cenario, altura);
      const rotas = rotasDoFluxo(pedidos, cards);
      ligacoes += rotas.size;
      falhas.push(...colados(pedidos, rotas).map((f) => `${onde}/h${altura}: ${f}`));
      for (const p of pedidos) {
        const outros = [...cards].filter(([id]) => id !== p.source && id !== p.target).map(([, c]) => c);
        if (colisoes(rotas.get(p.id)!, outros, cards.get(p.source), cards.get(p.target))) falhas.push(`${onde}/h${altura}: ${p.id} atravessa card`);
      }
    }
  }
  assert.ok(ligacoes > 0);
  assert.deepEqual(falhas, []);
});

const pontosDe = (d: string) => d.replace(/^M /, "").split(" L ").map((p) => {
  const [x, y] = p.split(" ").map(Number);
  return { x, y };
});

test("no desenho do PDF, a volta não cruza a chegada (ramo SIM) do card de onde sai", () => {
  for (const nome of ["atual", "proposto"] as const) {
    const cliente = criarClienteDeModelo("expedicao");
    const { ligacoes } = layoutDesenho(cliente.fluxos[0][nome]!, cliente.cargos);
    const volta = ligacoes.find((l) => l.origemId === "x3" && l.destinoId === "x4")!;
    const sim = ligacoes.find((l) => l.origemId === "d1" && l.destinoId === "x3")!;
    assert.equal(tracadosSeCruzam(pontosDe(volta.d), pontosDe(sim.d)), false, `${nome}: ${volta.d} × ${sim.d}`);
  }
});

test("concordância: menos de 2 é pessoa, de 2 em diante é pessoas", () => {
  assert.deepEqual([0.9, 1, 1.5, 1.96, 2].map(pessoasEmTempoIntegral), ["0,9 pessoa", "1,0 pessoa", "1,5 pessoa", "2,0 pessoas", "2,0 pessoas"]);
});

test("custos da Expedição intactos", () => {
  const cliente = criarClienteDeModelo("expedicao");
  const { atual, proposto } = cliente.fluxos[0];
  const c = compararCenarios(atual, proposto!, cliente);
  assert.equal(c.atual.totalMensal.toFixed(2), "33197.40");
  assert.equal(c.proposto.totalMensal.toFixed(2), "30507.42");
  assert.equal(c.resultadoLiquidoMensal.toFixed(2), "2689.98");
});

/** Todo texto visível de um modelo: nomes, descrições, premissas, rótulos e cadastro (ids ficam de fora). */
function textos(valor: unknown, chave = ""): string[] {
  if (typeof valor === "string") return /(^|[a-z])(id|ids|Id|Ids)$|^(origemModelo|source|target|sourceHandle|targetHandle|type|tipo|modo|tipoAtividade|modoCusto|logo|raiaTipo|criadoEm|atualizadoEm)$/.test(chave) ? [] : [valor];
  if (Array.isArray(valor)) return valor.flatMap((v) => textos(v, chave));
  if (valor && typeof valor === "object") return Object.entries(valor).flatMap(([k, v]) => textos(v, k));
  return [];
}

test("modelos prontos sem termos em inglês e sem siglas proibidas", () => {
  const ingles = /\b(receiving|receive|putaway|pick|picking|picker|pack|packing|ship|shipping|replenishment|staging|forward|short|move|use|adjust|intake|scan|tracking|checklist)\b/i;
  const siglas = new RegExp("\\b(" + [["API", "CS"], ["AS", "CM"], ["SC", "OR"]].map((p) => p.join("")).join("|") + ")\\b", "i");
  const ruins = MODELOS.flatMap((m) => textos([m.nome, m.descricao, m.frente ?? "", m.referencia ?? "", criarClienteDeModelo(m.id)])
    .filter((t) => ingles.test(t) || siglas.test(t)).map((t) => `${m.id}: ${t.slice(0, 90)}`));
  assert.deepEqual(ruins, []);
});

test("lista do celular: a atividade condicional diz o ramo e a pergunta; a que vem depois da junção não", () => {
  const condicoes = condicoesDoFluxo(criarClienteDeModelo("expedicao").fluxos[0].atual);
  assert.equal(condicoes.get("x3"), "Se SIM · Falta ou avaria de volume?");
  for (const id of ["x1", "x2", "x4", "x5", "x6"]) assert.equal(condicoes.get(id), undefined, id);
});

test("lista do celular: atividade alcançada também pelo retorno do outro ramo não é condicional (Armazenagem)", () => {
  const cenario = criarClienteModeloArmazemReferencia().fluxos.map((f) => f.atual)
    .find((c) => c.nodes.some((n) => n.data.label.startsWith("Baixar tarefa no WMS")))!;
  const condicoes = condicoesDoFluxo(cenario);
  const de = (inicio: string) => {
    const no = cenario.nodes.find((n) => n.data.label.startsWith(inicio));
    assert.ok(no, inicio);
    return condicoes.get(no.id);
  };
  assert.equal(de("Baixar tarefa no WMS"), undefined);
  assert.equal(de("Definir endereço alternativo"), "Se SIM · Endereço divergente ou ocupado?");
});

test("cargos dos modelos cabem inteiros no card do desenho, mesmo ao lado de dois logos", () => {
  const cargos = MODELOS.flatMap((m) => criarClienteDeModelo(m.id).cargos.map((c) => c.nome));
  for (const nome of cargos) {
    const { linhas } = linhasCargo(nome, 208 - 20 - 48);
    assert.ok(linhas.length <= 2, nome);
    assert.equal(linhas.join(" ").replace(/\s+/g, ""), nome.replace(/\s+/g, ""), nome);
  }
});

test("controles e miniatura só mudam o enquadramento quando cobririam o desenho", () => {
  const tela = { esquerda: 20, topo: 20, direita: 1420, base: 800 };
  const cantos = [{ left: 10, top: 600, right: 40, bottom: 800 }, { left: 1220, top: 640, right: 1420, bottom: 790 }];
  const elemento = [{ x: 0, y: 0, width: 1000, height: 500 }];
  assert.equal(cobreElemento({ x: 100, y: 50, zoom: 1 }, elemento, cantos), false);
  assert.equal(cobreElemento({ x: 300, y: 200, zoom: 1 }, elemento, cantos), true);
  const limites = { x: 0, y: 0, width: 2400, height: 700 };
  const vp = enquadramentoLivre(limites, areasSemCantos([tela], cantos, 1440, 10), 0.25)!;
  assert.equal(cobreElemento(vp, [limites], cantos), false);
});

test("celular: fluxo largo abre no começo, com a borda da tela no vão entre colunas", () => {
  const cards = Array.from({ length: 8 }, (_, i) => ({ x: 240 + i * 250, y: 40, width: 208, height: 100 }));
  const limites = { x: 0, y: 0, width: 2300, height: 440 };
  const vp = enquadramentoInicio(cards, limites, 390, 80)!;
  assert.ok(vp.zoom >= 0.45 && vp.zoom <= 0.8, String(vp.zoom));
  const borda = (390 - vp.x) / vp.zoom;
  assert.ok(cards.every((c) => c.x + c.width <= borda || c.x >= borda), `card cortado na borda ${borda}`);
  assert.equal(enquadramentoInicio(cards.slice(0, 1), { ...limites, width: 500 }, 390, 80), null);
});

test("o teste de separação é sensível: traçando cada ligação sozinha, o PCP cola", () => {
  const { cards, pedidos } = medir(cenariosProntos().find((c) => c.onde.startsWith("pcp/"))!.cenario, 120);
  const sozinhas = new Map(pedidos.map((p) => [p.id, rotasDoFluxo([p], cards).get(p.id)!]));
  assert.ok(colados(pedidos, sozinhas).some((r) => r.includes("lig-p7-p5")), colados(pedidos, sozinhas).join("; "));
});
