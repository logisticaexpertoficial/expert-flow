import { getEventListeners } from "node:events";
import assert from "node:assert/strict";
import { test } from "node:test";
import { classificarAtividades } from "../src/lib/coloracao.ts";
import { compararCenarios } from "../src/lib/comparativo.ts";
import { consolidarCenario, criarSeletorCalculos, deltasAtividades } from "../src/lib/consolidado.ts";
import { passagensEntreCargos } from "../src/lib/handoffs.ts";
import { projetarNo, areaAcimaDaFolha, deslocamentoParaVisivel } from "../src/lib/visibilidade.ts";
import { criarCacheTitulos, observarTitulo } from "../src/lib/tituloCanvas.ts";
import type { Cenario, Cliente, EtapaNode } from "../src/lib/tipos.ts";

const cargos = [{ id: "a", nome: "Ana", custoHora: 30 }, { id: "b", nome: "Bia", custoHora: 40 }];

function no(id: string, type = "decisao", cargoId: string | null = null): EtapaNode {
  return { id, type, position: { x: 0, y: 0 }, data: {
    label: id, tempoMinutos: 5, frequenciaMensal: 60, cargoId, sistemaIds: [], modo: "manual", custoHoraManual: null,
  } };
}

function grafo(ligacoes: string[]): Cenario {
  const ids = new Set(ligacoes.flatMap((e) => e.split("-")));
  return {
    nodes: [...ids].map((id) => id === "a" || id === "b" || id === "c" ? no(id, "etapa", id === "c" ? null : id) : no(id)),
    edges: ligacoes.map((id) => {
      const [source, target] = id.split("-");
      return { id, source, target };
    }),
  };
}

const passagem = (...arestaIds: string[]) => ({
  origem: "a", destino: "b", arestaIds, handoff: true, semCargo: false, rotulo: "Passagem: Ana → Bia",
});

test("passagens preservam a ordem dos ramos, param na atividade e descartam voltas de ciclos", () => {
  for (const ligacoes of [["a-b"], ["a-x", "x-b"], ["a-x", "x-y", "y-z", "z-b", "x-w", "w-z"]]) {
    assert.deepEqual(passagensEntreCargos(grafo(ligacoes), cargos), [passagem(...ligacoes)]);
  }
  const c = grafo(["a-x", "x-y", "y-x", "y-b", "x-c", "a-y", "b-a"]);
  assert.deepEqual(passagensEntreCargos(c, cargos), [
    passagem("a-x", "x-y", "y-b", "a-y"),
    { origem: "a", destino: "c", arestaIds: ["a-x", "x-c", "a-y", "y-x"], handoff: false, semCargo: true, rotulo: null },
    { origem: "b", destino: "a", arestaIds: ["b-a"], handoff: true, semCargo: false, rotulo: "Passagem: Bia → Ana" },
  ]);
});

test("24 diamantes encadeados preservam todas as arestas em menos de 50 ms", (t) => {
  const ligacoes = ["a-d0"];
  for (let i = 0; i < 24; i++) {
    ligacoes.push(`d${i}-x${i}`, `x${i}-d${i + 1}`, `d${i}-y${i}`, `y${i}-d${i + 1}`);
  }
  ligacoes.push("d24-b");
  const c = grafo(ligacoes);
  const inicio = performance.now();
  const resultado = passagensEntreCargos(c, cargos);
  const ms = performance.now() - inicio;
  t.diagnostic(`24 diamantes: ${ms.toFixed(3)} ms`);
  assert.ok(ms < 50);
  const ordem = ["a-d0"];
  for (let i = 0; i < 24; i++) ordem.push(`d${i}-x${i}`, `x${i}-d${i + 1}`);
  ordem.push("d24-b");
  for (let i = 23; i >= 0; i--) ordem.push(`d${i}-y${i}`, `y${i}-d${i + 1}`);
  assert.deepEqual(resultado, [passagem(...ordem)]);
});

function sintetico(total: number): Cliente {
  const atual: Cenario = { nodes: [], edges: [] };
  let anterior = "";
  for (let i = 0; i < total; i++) {
    const id = String(i);
    const tipo = i % 30 === 0 ? "raia" : i % 7 === 0 ? "decisao" : "etapa";
    const n = no(id, tipo, cargos[i % 2].id);
    n.position = { x: (i % 30) * 240, y: Math.floor(i / 30) * 300 };
    atual.nodes.push(n);
    if (tipo === "raia") continue;
    n.raiaId = String(i - i % 30);
    if (i % 3 === 0) n.data.sistemaIds = ["s"];
    if (anterior) atual.edges.push({ id, source: anterior, target: id });
    anterior = id;
  }
  const proposto = structuredClone(atual);
  for (const n of proposto.nodes) if (n.type === "etapa") n.data.tempoMinutos = 3;
  const base = { id: "1", nome: "Teste", criadoEm: "", atualizadoEm: "" };
  return { ...base, cargos, recursos: [], sistemas: [{ id: "s", nome: "Pedidos", custoMensal: 100, custoPorUso: 1, logo: null }],
    fluxos: [{ ...base, atual, proposto, premissas: "" }] };
}

for (const total of [150, 300]) {
  test(`${total} nós por cenário com fases, decisões, cargos e sistemas`, (t) => {
    const cliente = sintetico(total);
    const fluxo = cliente.fluxos[0];
    const { atual } = fluxo;
    const proposto = fluxo.proposto!;
    const medir = <T>(nome: string, calcular: () => T) => {
      const resultado = calcular();
      const tempos = Array.from({ length: 9 }, () => {
        const inicio = performance.now();
        calcular();
        return performance.now() - inicio;
      }).sort((a, b) => a - b);
      t.diagnostic(`${total} nós, ${nome}, mediana: ${tempos[4].toFixed(3)} ms`);
      assert.ok(tempos[4] < 50);
      return resultado;
    };
    const card = medir("consolidado", () => consolidarCenario(atual, cliente, { cenario: proposto, nome: "proposto" }));
    const comp = medir("comparativo", () => compararCenarios(atual, proposto, cliente));
    const passagens = medir("passagens", () => passagensEntreCargos(atual, cargos));
    assert.equal(card.totalMensal, comp.atual.totalMensal);
    assert.ok(passagens.length > total / 2);
    assert.deepEqual(classificarAtividades(fluxo, "proposto", cliente, deltasAtividades(atual, proposto, cliente)),
      classificarAtividades(fluxo, "proposto", cliente));
  });

  test(`${total} nós: seleção, medidas e posição preservam a referência usada pelo consolidado`, () => {
    const cliente = sintetico(total);
    const selecionar = criarSeletorCalculos();
    const base = selecionar(cliente);
    function alterar(fn: (c: Cenario) => void) {
      const f = cliente.fluxos[0];
      const atual = { nodes: f.atual.nodes.map((n) => ({ ...n })), edges: f.atual.edges.map((e) => ({ ...e })) };
      fn(atual);
      return selecionar({ ...cliente, fluxos: [{ ...f, atual }] });
    }
    assert.equal(alterar((c) => { c.nodes[1].selected = true; c.edges[0].selected = true; }), base);
    assert.equal(alterar((c) => { c.nodes[1].position = { x: 7, y: 3 }; c.nodes[1].width = 208; }), base);
    assert.notEqual(alterar((c) => { c.nodes[1].raiaId = "30"; }), base);
    selecionar(cliente);
    assert.notEqual(alterar((c) => { c.nodes[1].data = { ...c.nodes[1].data, tempoMinutos: 12 }; }), base);
    selecionar(cliente);
    assert.notEqual(alterar((c) => { c.edges[0].target = "9"; }), base);
    assert.notEqual(selecionar({ ...cliente, cargos: [] }), base);
  });
}

test("títulos repetidos reutilizam medidas até mudar a largura, a fonte ou atingir o limite", () => {
  const cache = criarCacheTitulos(2);
  let medicoes = 0;
  const medir = () => {
    medicoes++;
    return { nome: "Receber", palavras: ["Receber"] };
  };
  const obter = (largura: number, fonte = 14) => cache.obter(["Receber", "font-medium", fonte, 12, largura, 3], medir);
  const primeira = obter(180);
  for (let i = 0; i < 300; i++) assert.equal(obter(180), primeira);
  assert.equal(medicoes, 1);
  obter(190);
  obter(190, 18);
  assert.notEqual(obter(180), primeira);
  cache.limpar();
  obter(180);
  assert.equal(medicoes, 5);
});

test("seleção fora da tela traz a atividade virtualizada para cima da folha sem consultar o DOM", () => {
  const desenho = Object.create({ left: 100, top: 60, right: 900, bottom: 660 });
  const area = areaAcimaDaFolha(desenho, { left: 100, top: 460, right: 900, bottom: 660 });
  const vista = { x: -50, y: 20, zoom: 0.5 };
  const tamanho = { largura: 200, altura: 120 };
  for (const total of [100, 240]) {
    const nos = sintetico(total).fluxos[0].atual.nodes;
    const alvo = nos.find((n) => n.id === String(total - 1))!;
    const no = total === 100 ? alvo : { ...alvo, positionAbsolute: { x: 3000, y: 2000 }, width: 240, height: 160 };
    const d = deslocamentoParaVisivel(projetarNo(no, tamanho, vista, desenho), area);
    assert.deepEqual(d, total === 100 ? { x: -354, y: -154 } : { x: -794, y: -724 });
    const destino = { ...vista, x: vista.x + d.x, y: vista.y + d.y };
    assert.deepEqual(deslocamentoParaVisivel(projetarNo(no, tamanho, destino, desenho), area), { x: 0, y: 0 });
  }
});

test("títulos compartilham ResizeObserver e liberam elementos e fontes ao desmontar", async () => {
  const fontes = new EventTarget();
  const ativos = new Set<Element>();
  let criados = 0, desconectados = 0;
  let emitir: (alvo: Element) => void;
  class Observador {
    constructor(callback: ResizeObserverCallback) {
      criados++;
      emitir = (target) => callback([{ target, contentRect: { width: 123 } } as ResizeObserverEntry], this);
    }
    observe(el: Element) { ativos.add(el); }
    unobserve(el: Element) { ativos.delete(el); }
    disconnect() { desconectados++; }
  }
  Object.assign(globalThis, { ResizeObserver: Observador, document: { fonts: fontes } });
  try {
    const elemento = () => ({ clientWidth: 80, hasAttribute: () => false }) as unknown as Element;
    const a = elemento(), b = elemento();
    const medidas: number[] = [];
    const sairA = observarTitulo(a, (n) => medidas.push(n));
    const sairB = observarTitulo(b, (n) => medidas.push(n));
    assert.equal(criados, 1);
    assert.equal(ativos.size, 2);
    sairA();
    assert.equal(ativos.has(a), false);
    emitir!(a);
    emitir!(b);
    fontes.dispatchEvent(new Event("loadingdone"));
    assert.deepEqual(medidas, [80, 80, 123, 80]);
    sairB();
    assert.equal(ativos.size, 0);
    await Promise.resolve();
    assert.equal(desconectados, 1);
    assert.equal(getEventListeners(fontes, "loadingdone").length, 0);
    emitir!(b);
    assert.equal(medidas.length, 4);
  } finally {
    Reflect.deleteProperty(globalThis, "ResizeObserver");
    Reflect.deleteProperty(globalThis, "document");
  }
});
